import { z } from 'zod';
import dedent from 'dedent';
import { Logger } from 'tslog';
import { nanoid } from 'nanoid';
import { parallel } from 'radash';
import { generateObject } from 'ai';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';

import { getModel } from '@app/utils/ai/models';
import { getClassificationProviderOptions } from '@app/utils/ai/classificationOptions';
import { workflowTempStore } from '@app/utils/workflowTempStore';
import { getWorkspaceVectorNamespace } from '@app/utils/vectorDB';
import { SourcesService } from '@app/domains/Sources/Sources.service';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

const log = new Logger({ name: 'web-source-pipeline' });

// --- Types ---

export type FormattedContent = {
  title: string;
  summary: string;
  content: string;
  url: string;
};

export type RawPage = {
  url: string;
  rawContent: string;
};

export type SourceContext = {
  sourceId: SourceId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};

// --- Schema ---

export const formattedContentSchema = z.object({
  title: z.string(),
  summary: z.string(),
  content: z.string(),
});

// --- Content Chunking ---

const CHUNK_SIZE = 600;
const CHUNK_OVERLAP = 60;
const MIN_CHUNK_LENGTH = 100;

export const splitContentIntoChunks = async (
  content: string,
  minChunkLength = MIN_CHUNK_LENGTH
) => {
  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: CHUNK_SIZE,
    chunkOverlap: CHUNK_OVERLAP,
    separators: ['\n\n', '\n', '. ', ' ', ''],
  });

  const chunks = await textSplitter.splitText(content);
  return chunks.filter((chunk) => chunk.length >= minChunkLength);
};

// --- AI Formatting ---

const formatPage = async ({ rawContent, url }: RawPage): Promise<FormattedContent> => {
  const { object: result } = await generateObject({
    model: getModel('default'),
    schema: formattedContentSchema,
    temperature: 0.3,
    providerOptions: getClassificationProviderOptions(),
    prompt: dedent`
        <task>
        Clean and format the following web content into clean, readable data.

        Remove all navigation elements, advertisements, cookie notices, and other irrelevant website elements.

        Keep only the main content that would be useful for knowledge extraction.

        Return the data in JSON format with the following fields:

        - title: The main title of the content
        - summary: A 2-3 sentence summary of the content
        - content: The cleaned content in markdown format
        </task>

        <response_format>
          Format your response as an object with the following fields:
          - title: The main title of the content
          - summary: A 1-2 sentence summary of the content
          - content: The cleaned content in markdown format.

          <example_valid_output>
          {
            "title": "The main title of the content",
            "summary": "A 1-2 sentence summary of the content",
            "content": "The cleaned content in markdown format."
          }
          </example_valid_output>
        </response_format>

        <input>
          Here's the content to process:
          ${rawContent}
        </input>
      `,
    system:
      'You are an expert at taking raw content from a website and extracting relevant information into structured data.',
  });

  return { ...result, url };
};

/**
 * Format raw pages with AI in parallel, with per-page error handling.
 * Failed pages get their link status updated to 'error'.
 * Returns only successfully formatted pages.
 */
export const formatRawPagesWithAI = async (
  pages: RawPage[],
  sourceId: SourceId
): Promise<FormattedContent[]> => {
  log.info('Formatting content with AI', {
    sourceId,
    pagesCount: pages.length,
  });

  type FormatResult =
    | { success: true; data: FormattedContent }
    | { success: false; url: string; error: unknown };

  const results = await parallel(5, pages, async (page): Promise<FormatResult> => {
    try {
      const data = await formatPage({
        rawContent: page.rawContent,
        url: page.url,
      });
      return { success: true, data };
    } catch (error) {
      /**
       * Shorten error message to first period or 100 characters
       * since AI schema errors can include the full content
       */
      const errorMessage =
        error instanceof Error
          ? error.message.includes('.')
            ? error.message.slice(0, error.message.indexOf('.') + 1)
            : error.message.slice(0, 100)
          : 'Failed to format content with AI';

      log.error('Failed to format page content', {
        url: page.url,
        error: errorMessage,
        sourceId,
      });

      await SourcesService.updateWebSourceLinkStatus({
        sourceId,
        updates: [{ url: page.url, status: 'error' as const, error: errorMessage }],
      });

      return { success: false, url: page.url, error };
    }
  });

  return results
    .filter((r): r is { success: true; data: FormattedContent } => r.success)
    .map((r) => r.data);
};

// --- Persistence ---

export const saveFormattedContent = async (content: FormattedContent[], ctx: SourceContext) => {
  log.info('Saving formatted content to Firestore', {
    sourceId: ctx.sourceId,
    pagesCount: content.length,
  });

  await SourcesService.updateWebSourceLinkStatus({
    sourceId: ctx.sourceId,
    updates: content.map((r) => ({
      url: r.url,
      title: r.title,
      status: 'saving' as const,
    })),
  });

  await SourcesService.saveWebsiteSourceDocuments({
    sourceId: ctx.sourceId,
    projectId: ctx.projectId,
    workspaceId: ctx.workspaceId,
    documents: content,
  });
};

export const vectorizeFormattedContent = async (
  content: FormattedContent[],
  ctx: SourceContext
) => {
  log.info('Vectorizing content', { sourceId: ctx.sourceId });

  const namespace = getWorkspaceVectorNamespace(ctx.workspaceId);

  await SourcesService.updateWebSourceLinkStatus({
    sourceId: ctx.sourceId,
    updates: content.map((r) => ({
      url: r.url,
      status: 'vectorizing' as const,
    })),
  });

  // Sequential processing per page to avoid overwhelming the vector DB
  // eslint-disable-next-line no-restricted-syntax
  for (const result of content) {
    // eslint-disable-next-line no-await-in-loop
    const chunks = await splitContentIntoChunks(result.content);

    log.info('Split content into chunks', {
      url: result.url,
      totalChunks: chunks.length,
    });

    const vectors = chunks.map((chunk) => ({
      data: chunk,
      id: `${ctx.sourceId}_${nanoid()}`,
      metadata: {
        sourceId: ctx.sourceId,
        projectId: ctx.projectId,
        url: result.url,
        title: result.title,
        summary: result.summary,
      },
    }));

    const batchSize = 100;
    for (let i = 0; i < vectors.length; i += batchSize) {
      // eslint-disable-next-line no-await-in-loop
      await namespace.upsert(vectors.slice(i, i + batchSize));
    }

    log.info('Upserted vectors', {
      url: result.url,
      totalVectors: vectors.length,
    });
  }
};

// --- Finalization ---

export const finalizeSourceProcessing = async (
  content: FormattedContent[],
  ctx: SourceContext,
  cleanupStorageUrls: string[] = []
) => {
  log.info('Finalizing source processing', { sourceId: ctx.sourceId });

  const promises: Promise<unknown>[] = [
    SourcesService.updateWebSourceLinkStatus({
      sourceId: ctx.sourceId,
      updates: content.map((r) => ({
        url: r.url,
        status: 'completed' as const,
      })),
    }),
    SourcesService.updateSourceStatus({
      sourceId: ctx.sourceId,
      projectId: ctx.projectId,
      type: 'website',
      status: content.length > 0 ? 'ready' : 'error',
    }),
  ];

  cleanupStorageUrls.forEach((storageUrl) => {
    promises.push(workflowTempStore.deleteQuietly(storageUrl, { sourceId: ctx.sourceId }));
  });

  await Promise.all(promises);
};
