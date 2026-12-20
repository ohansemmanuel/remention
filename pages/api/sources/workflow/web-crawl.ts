import { Logger } from 'tslog';
import { nanoid } from 'nanoid';
import { TavilyCrawlResponse } from '@tavily/core';
import { serve } from '@upstash/workflow/nextjs';
import { object, string, ValidationError } from 'yup';

import { getTavilyClient } from '@app/utils/tavily';
import { STORAGE_BUCKETS } from '@app/constants/storage';
import { workflowTempStore } from '@app/utils/workflowTempStore';
import { SourcesService } from '@app/domains/Sources/Sources.service';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { createWorkflowApiHandler } from '@app/utils/createWorkflowApiHandler';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { transformWebSourceUrl } from '@app/domains/Sources/Sources.utils/transformWebSourceUrl';

import {
  formatRawPagesWithAI,
  saveFormattedContent,
  vectorizeFormattedContent,
  finalizeSourceProcessing,
  type SourceContext,
} from '@app/domains/Sources/Sources.workflows/webSourcePipeline';

const log = new Logger({ name: 'source-crawl-workflow' });

const workflowTriggerSchema = object({
  sourceId: string().required('Source ID is required'),
  projectId: string().required('Project ID is required'),
  workspaceId: string().required('Workspace ID is required'),
  url: string()
    .url('Invalid URL')
    .required('URL is required')
    .transform((value: string) => transformWebSourceUrl(value)),
});

const { POST: upstashPostHandler } = serve(async (context) => {
  const initialStepResults = await context.run('Validate Trigger Data', async () => {
    const requestData = context.requestPayload;

    log.info('Received workflow trigger', { requestData });

    try {
      const validatedData = await workflowTriggerSchema.validate(requestData, {
        abortEarly: true,
        stripUnknown: true,
      });

      const { sourceId, projectId, workspaceId, url } = validatedData;

      if (!url || url === '') {
        log.error('No valid URL provided', { url });
        return null;
      }

      log.info('Starting web crawl workflow', {
        url,
        sourceId,
        projectId,
        workspaceId,
      });

      return {
        url,
        sourceId: sourceId as SourceId,
        projectId: projectId as ProjectId,
        workspaceId: workspaceId as WorkspaceId,
      };
    } catch (error) {
      if (error instanceof ValidationError) {
        log.error('Validation error', { error: error.errors });
        return null;
      }

      log.error(error);
      return null;
    }
  });

  if (!initialStepResults) {
    log.error('Invalid initial step results', { initialStepResults });
    await context.cancel();
    return;
  }

  const { sourceId, projectId, workspaceId, url } = initialStepResults;
  const ctx: SourceContext = { sourceId, projectId, workspaceId };

  /**
   * Crawl website using Tavily.
   * Uses the full URL (not just origin) so that crawling
   * starts from the user's intended starting point.
   */
  const crawlResults = await context.run('Crawl website with Tavily', async () => {
    log.info('Starting Tavily crawl', { sourceId, url });

    const tavilyResult = await getTavilyClient('websiteSources').crawl(url, {
      instructions:
        'Build a comprehensive knowledge base. Prioritize product info, features, pricing, blogs, documentation, tutorials, and company pages. Extract meaningful content. Skip navigation, ads, cookies, and repetitive elements.',
      maxDepth: 2,
      maxBreadth: 10,
      limit: 15,
      allowExternal: false,
      extractDepth: 'advanced',
    });

    const responseSize = Buffer.byteLength(JSON.stringify(tavilyResult), 'utf8');
    const maxSize = 3 * 1024 * 1024;

    log.info('Crawl response size', {
      sourceId,
      sizeInMB: (responseSize / (1024 * 1024)).toFixed(2),
      resultsCount: tavilyResult.results?.length || 0,
    });

    if (responseSize > maxSize) {
      const storageKey = `${STORAGE_BUCKETS.SOURCE_WORKFLOW_TEMP}/${sourceId}_${nanoid()}.json`;
      log.info('Storing large crawl results in the workflow temp store', { sourceId, storageKey });

      await workflowTempStore.put(storageKey, tavilyResult);

      return { type: 'url' as const, url: storageKey };
    }

    return {
      type: 'data' as const,
      results: tavilyResult.results || [],
      baseUrl: tavilyResult.baseUrl || url,
      responseTime: tavilyResult.responseTime || 0,
    };
  });

  /**
   * Process crawl results and initialize status tracking for all discovered URLs.
   */
  const rawPages = await context.run('Process crawl results', async () => {
    let crawlData: TavilyCrawlResponse;

    if (crawlResults.type === 'url') {
      log.info('Fetching crawl results from the workflow temp store', {
        sourceId,
        storageUrl: crawlResults.url,
      });

      crawlData = await workflowTempStore.get<TavilyCrawlResponse>(crawlResults.url);
    } else {
      crawlData = {
        baseUrl: crawlResults.baseUrl,
        responseTime: crawlResults.responseTime,
        results: crawlResults.results,
      };
    }

    if (!crawlData.results || crawlData.results.length === 0) {
      log.warn('No results from crawl', { sourceId });
      return [];
    }

    const normalizedResults = crawlData.results.map((r) => ({
      ...r,
      url: transformWebSourceUrl(r.url),
    }));

    const crawledUrls = normalizedResults.map((r) => r.url);

    await SourcesService.initializeWebSourceLinksStatusTracking({
      urls: crawledUrls,
      sourceId,
      projectId,
      workspaceId,
    });

    await SourcesService.updateWebSourceLinkStatus({
      sourceId,
      updates: crawledUrls.map((u) => ({ url: u, status: 'formatting' as const })),
    });

    log.info('Initialized tracking for crawled pages', {
      sourceId,
      count: crawledUrls.length,
    });

    return normalizedResults.map((r) => ({ url: r.url, rawContent: r.rawContent }));
  });

  /**
   * If crawl returned no results, fall back to extract on the original URL.
   * Some sites (SPAs, sites with restrictive robots.txt, etc.) don't crawl
   * well but can still be extracted directly.
   */
  let pagesToProcess = rawPages || [];
  const cleanupStorageUrls: string[] = crawlResults.type === 'url' ? [crawlResults.url] : [];

  if (pagesToProcess.length === 0) {
    log.warn('Crawl returned no results, falling back to extract', {
      sourceId,
      url,
    });

    pagesToProcess = await context.run('Fallback: Extract homepage content', async () => {
      const extractResult = await getTavilyClient('websiteSources').extract([url], {
        includeImages: false,
        extractDepth: 'advanced',
      });

      if (!extractResult.results || extractResult.results.length === 0) {
        log.error('Extract fallback also returned no results', {
          sourceId,
          url,
          failedUrls: extractResult.failedResults?.map((r) => r.url),
        });
        return [];
      }

      const normalizedUrl = transformWebSourceUrl(url);

      await SourcesService.initializeWebSourceLinksStatusTracking({
        urls: [normalizedUrl],
        sourceId,
        projectId,
        workspaceId,
      });

      await SourcesService.updateWebSourceLinkStatus({
        sourceId,
        updates: [{ url: normalizedUrl, status: 'formatting' as const }],
      });

      return extractResult.results.map((r) => ({
        url: transformWebSourceUrl(r.url),
        rawContent: r.rawContent,
      }));
    });
  }

  if (pagesToProcess.length === 0) {
    log.error('No content from crawl or extract fallback', { sourceId });
    await context.run('Finalize - no content', () =>
      finalizeSourceProcessing([], ctx, cleanupStorageUrls)
    );
    return;
  }

  const successfulContent = await context.run('Format content with AI', () =>
    formatRawPagesWithAI(pagesToProcess, sourceId)
  );

  await context.run('Save to Firestore', () => saveFormattedContent(successfulContent, ctx));

  await context.run('Vectorize content', () => vectorizeFormattedContent(successfulContent, ctx));

  await context.run('Update source with discovered URLs', async () => {
    log.info('Updating source with discovered URLs', {
      sourceId,
      discoveredCount: successfulContent.length,
    });

    const updateResult = await SourcesService.updateWebsiteSource({
      sourceId,
      projectId,
      workspaceId,
      data: {
        addLinks: successfulContent.map((r) => ({ url: r.url })),
      },
      skipWorkflowTrigger: true,
    });

    if (updateResult.type === 'source_not_found') {
      log.error('Source was deleted during crawl workflow', { sourceId });
      throw new Error(`Source ${sourceId} not found when adding discovered URLs`);
    }
  });

  await context.run('Finalize processing', () =>
    finalizeSourceProcessing(successfulContent, ctx, cleanupStorageUrls)
  );
});

export default createWorkflowApiHandler(upstashPostHandler);
