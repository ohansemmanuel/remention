import { Logger } from 'tslog';
import { nanoid } from 'nanoid';
import { TavilyExtractResponse } from '@tavily/core';
import { cluster } from 'radash';
import { serve } from '@upstash/workflow/nextjs';
import { array, object, string, ValidationError } from 'yup';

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

const log = new Logger({ name: 'source-workflow' });

const workflowTriggerSchema = object({
  sourceId: string().required('Source ID is required'),
  projectId: string().required('Project ID is required'),
  workspaceId: string().required('Workspace ID is required'),
  links: array()
    .of(string().url('Invalid URL').required('URL is required'))
    .transform((value) =>
      value.map((v: string) => transformWebSourceUrl(v)).filter((v: string) => v !== '')
    )
    .required('Links are required'),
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

      const { sourceId, projectId, workspaceId, links } = validatedData;

      if (links.length === 0) {
        log.error('No valid links provided', { links });
        return null;
      }

      if (links.length > 499) {
        log.error(
          'Maximum number of links (500) exceeded. Please reduce links or split into multiple sources.'
        );
        return null;
      }

      log.info('Starting web source processing workflow', {
        links,
        sourceId,
        projectId,
        workspaceId,
      });

      const validLinks = links.filter(Boolean) as string[];

      return {
        links: validLinks,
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

  const { sourceId, projectId, workspaceId, links } = initialStepResults;
  const ctx: SourceContext = { sourceId, projectId, workspaceId };

  /**
   * Split links into chunks of 3.
   * updateWebSourceLinkStatus relies on <30 urls in Firestore "in" operator.
   */
  const chunks = cluster(links, 3);
  let anyChunkProcessed = false;

  // Chunks must be processed sequentially — each chunk's Firestore
  // status updates must complete before the next chunk starts.
  // eslint-disable-next-line no-restricted-syntax
  for (let i = 0; i < chunks.length; i += 1) {
    const chunk = chunks[i];

    // eslint-disable-next-line no-await-in-loop
    await context.run('Initialize links status tracking', async () => {
      await SourcesService.initializeWebSourceLinksStatusTracking({
        urls: chunk,
        sourceId,
        projectId,
        workspaceId,
      });

      log.info('Initialized links status tracking', { sourceId });
    });

    // eslint-disable-next-line no-await-in-loop
    const extractContentResults = await context.run('Extract content from URLs', async () => {
      const tavilyResult = await getTavilyClient('websiteSources').extract(chunk, {
        includeImages: false,
        extractDepth: 'advanced',
      });

      const responseSize = Buffer.byteLength(JSON.stringify(tavilyResult), 'utf8');
      const maxSize = 3 * 1024 * 1024;

      if (responseSize > maxSize) {
        const storageKey = `${STORAGE_BUCKETS.SOURCE_WORKFLOW_TEMP}/${sourceId}_${nanoid()}.json`;
        log.info('Storing large extraction results in the workflow temp store', {
          sourceId,
          storageKey,
        });

        await workflowTempStore.put(storageKey, tavilyResult);

        return { type: 'url' as const, url: storageKey };
      }

      return {
        type: 'data' as const,
        results: tavilyResult.results,
        failedResults: tavilyResult.failedResults,
      };
    });

    // eslint-disable-next-line no-await-in-loop
    const rawPages = await context.run('Process extraction results', async () => {
      let results: TavilyExtractResponse['results'];
      let failedResults: TavilyExtractResponse['failedResults'];

      if (extractContentResults.type === 'url') {
        log.info('Fetching extraction results from the workflow temp store', {
          sourceId,
          storageUrl: extractContentResults.url,
        });

        const data = await workflowTempStore.get<TavilyExtractResponse>(extractContentResults.url);
        results = data.results;
        failedResults = data.failedResults;
      } else {
        results = extractContentResults.results;
        failedResults = extractContentResults.failedResults;
      }

      const successUpdates = results.map((r) => ({
        url: r.url,
        status: 'formatting' as const,
      }));

      const failedUpdates = failedResults.map((r) => ({
        url: r.url,
        status: 'error' as const,
        error: r.error || 'Failed to extract content',
      }));

      log.info('Updating extraction statuses', {
        success: successUpdates.length,
        failed: failedUpdates.length,
      });

      await SourcesService.updateWebSourceLinkStatus({
        sourceId,
        updates: [...successUpdates, ...failedUpdates],
      });

      return results.map((r) => ({
        url: r.url,
        rawContent: r.rawContent,
      }));
    });

    if (rawPages && rawPages.length > 0) {
      anyChunkProcessed = true;

      // eslint-disable-next-line no-await-in-loop
      const successfulContent = await context.run('Format content with AI', () =>
        formatRawPagesWithAI(rawPages, sourceId)
      );

      // eslint-disable-next-line no-await-in-loop
      await context.run('Save to Firestore', () => saveFormattedContent(successfulContent, ctx));

      // eslint-disable-next-line no-await-in-loop
      await context.run('Vectorize content', () =>
        vectorizeFormattedContent(successfulContent, ctx)
      );

      // eslint-disable-next-line no-await-in-loop
      await context.run('Finalize chunk processing', () =>
        finalizeSourceProcessing(
          successfulContent,
          ctx,
          extractContentResults.type === 'url' ? [extractContentResults.url] : []
        )
      );
    } else {
      log.warn('No pages to process in this chunk', {
        sourceId,
        chunkIndex: i,
      });
    }
  }

  if (!anyChunkProcessed) {
    await context.run('Finalize - no content extracted', () => finalizeSourceProcessing([], ctx));
  }
});

export default createWorkflowApiHandler(upstashPostHandler);
