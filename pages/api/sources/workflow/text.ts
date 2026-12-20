import { z } from 'zod';
import dedent from 'dedent';
import { Logger } from 'tslog';
import { nanoid } from 'nanoid';
import { generateObject } from 'ai';
import { cluster, parallel } from 'radash';
import { serve } from '@upstash/workflow/nextjs';
import { array, object, string, ValidationError } from 'yup';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';

import { getModel } from '@app/utils/ai/models';
import { getClassificationProviderOptions } from '@app/utils/ai/classificationOptions';
import { getWorkspaceVectorNamespace } from '@app/utils/vectorDB';
import { SourcesService } from '@app/domains/Sources/Sources.service';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { createWorkflowApiHandler } from '@app/utils/createWorkflowApiHandler';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { createTextSourceDocumentUrl } from '@app/domains/Sources/Sources.utils/createTextSourceDocumentUrl';

const log = new Logger({ name: 'text-source-workflow' });

const formattedContentSchema = z.object({
  title: z.string(),
  summary: z.string(),
});

const deriveTitleAndSummary = async (rawContent: string) => {
  const { object: titleAndSummary } = await generateObject({
    model: getModel('default'),
    schema: formattedContentSchema,
    temperature: 0.3,
    providerOptions: getClassificationProviderOptions(),
    prompt: dedent`
            <task>
            Generate a concise title and a short summary for the following text.
            Do not rewrite or clean the content itself.

            Return the data in JSON format with the following fields:

            - title: The main title of the content
            - summary: A 1-2 sentence summary of the content
            </task>

            <response_format>
              Format your response as an object with the following fields:
              - title: The main title of the content
              - summary: A 1-2 sentence summary of the content.

              <example_valid_output>
              {
                "title": "The main title of the content",
                "summary": "A 1-2 sentence summary of the content"
              }
              </example_valid_output>
            </response_format>

            <input>
              Here's the content to process:
              ${rawContent}
            </input>
            `,
    system:
      'You are an expert at taking raw text and extracting relevant information into structured data.',
  });

  return titleAndSummary;
};

const processContentWithLangChain = async (content: string, minChunkLength = 100) => {
  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 200,
    chunkOverlap: 0,
    separators: ['\n\n', '\n', '. ', ' ', ''],
  });

  const chunks = await textSplitter.splitText(content);

  return chunks.filter((chunk) => chunk.length >= minChunkLength);
};

const workflowTriggerSchema = object({
  sourceId: string().required('Source ID is required'),
  projectId: string().required('Project ID is required'),
  workspaceId: string().required('Workspace ID is required'),
  blocks: array()
    .of(
      object({
        id: string().required('Block ID is required'),
        content: string()
          .transform((value) => (typeof value === 'string' ? value.trim() : ''))
          .min(1, 'Block content is required')
          .required('Block content is required'),
      })
    )
    .min(1, 'Blocks are required')
    .max(499, 'Maximum number of blocks (500) exceeded')
    .required('Blocks are required'),
});

export const { POST: upstashPostHandler } = serve(async (context) => {
  const initialStepResults = await context.run('Validate Trigger Data', async () => {
    const requestData = context.requestPayload;

    log.info('Received workflow trigger', { requestData });

    try {
      const validatedData = await workflowTriggerSchema.validate(requestData, {
        abortEarly: true,
        stripUnknown: true,
      });

      const { sourceId, projectId, workspaceId, blocks } = validatedData;

      if (blocks.length === 0) {
        log.error('No blocks provided', { blocks });
        return null;
      }

      log.info('Starting text source processing workflow', {
        sourceId,
        projectId,
        workspaceId,
        blocksCount: blocks.length,
      });

      const typedResults = {
        blocks,
        sourceId: sourceId as SourceId,
        projectId: projectId as ProjectId,
        workspaceId: workspaceId as WorkspaceId,
      };

      return typedResults;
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

  const { sourceId, projectId, workspaceId, blocks } = initialStepResults;

  const chunks = cluster(blocks, 3);

  /* eslint-disable no-await-in-loop, no-restricted-syntax -- Upstash Workflow steps (context.run) must run one after another */
  for (let i = 0; i < chunks.length; i += 1) {
    const chunk = chunks[i];

    await context.run('Initialize block status tracking', async () => {
      await SourcesService.initializeTextSourceBlocksStatusTracking({
        sourceId,
        projectId,
        workspaceId,
        blocks: chunk.map((block) => block.id),
      });

      log.info('Initialized block status tracking', {
        sourceId,
        blocksCount: chunk.length,
      });

      return {
        type: 'success',
        msg: `Initialized block status tracking for ${chunk.length} blocks`,
      };
    });

    const formattedContentResults = await context.run(
      'Derive title and summary with AI',
      async () => {
        log.info('Deriving title and summary with AI', {
          sourceId,
        });

        const formattedResults = await parallel(5, chunk, async (block) => {
          try {
            const result = await deriveTitleAndSummary(block.content);

            return {
              success: true,
              data: { ...result, blockId: block.id, content: block.content },
            };
          } catch (error) {
            const errorMessage =
              error instanceof Error
                ? error.message.includes('.')
                  ? error.message.slice(0, error.message.indexOf('.') + 1)
                  : error.message.slice(0, 100)
                : 'Failed to format content with AI';

            log.error('Failed to process text block', {
              error: errorMessage,
              sourceId,
              blockId: block.id,
            });

            await SourcesService.updateTextSourceBlockStatus({
              sourceId,
              updates: [
                {
                  blockId: block.id,
                  status: 'error',
                  error: errorMessage,
                },
              ],
            });

            return { success: false, blockId: block.id, error };
          }
        });

        const successfulResults = formattedResults
          .filter((result): result is { success: true; data: any } => result.success)
          .map((result) => result.data);

        return successfulResults;
      }
    );

    await context.run('Save formatted content to Firestore', async () => {
      log.info('Saving formatted content to Firestore', {
        sourceId,
      });

      await SourcesService.updateTextSourceBlockStatus({
        sourceId,
        updates: formattedContentResults.map((result) => ({
          blockId: result.blockId,
          title: result.title,
          status: 'saving',
        })),
      });

      await SourcesService.saveTextSourceDocuments({
        sourceId,
        projectId,
        workspaceId,
        documents: formattedContentResults.map((result) => ({
          blockId: result.blockId,
          title: result.title,
          summary: result.summary,
          content: result.content,
        })),
      });
    });

    await context.run('Process and vectorize content', async () => {
      log.info('Processing content with LangChain and vectorizing', { sourceId });

      const namespace = getWorkspaceVectorNamespace(workspaceId);

      await SourcesService.updateTextSourceBlockStatus({
        sourceId,
        updates: formattedContentResults.map((result) => ({
          blockId: result.blockId,
          status: 'vectorizing',
        })),
      });

      for (const result of formattedContentResults) {
        const contentChunks = await processContentWithLangChain(result.content, 100);

        log.info('Split content into chunks', {
          blockId: result.blockId,
          totalChunks: contentChunks.length,
        });

        const vectorsToUpsert = contentChunks.map((contentChunk) => ({
          data: contentChunk,
          id: `${sourceId}_${nanoid()}`,
          metadata: {
            sourceId,
            projectId,
            url: createTextSourceDocumentUrl(result.blockId),
            title: result.title,
            summary: result.summary,
          },
        }));

        const batchSize = 100;

        for (let offset = 0; offset < vectorsToUpsert.length; offset += batchSize) {
          const batch = vectorsToUpsert.slice(offset, offset + batchSize);

          await namespace.upsert(batch);
        }

        log.info('Successfully upserted batch to Upstash Vector', {
          blockId: result.blockId,
          totalVectors: vectorsToUpsert.length,
        });
      }
    });

    await context.run('Final updates and cleanups', async () => {
      log.info('Final updates and cleanups', {
        sourceId,
      });

      await Promise.all([
        SourcesService.updateTextSourceBlockStatus({
          sourceId,
          updates: formattedContentResults.map((result) => ({
            blockId: result.blockId,
            status: 'completed',
          })),
        }),
        SourcesService.updateSourceStatus({
          sourceId,
          projectId,
          type: 'text',
          status: formattedContentResults.length > 0 ? 'ready' : 'error',
        }),
      ]);
    });
  }
  /* eslint-enable no-await-in-loop, no-restricted-syntax */
});

export default createWorkflowApiHandler(upstashPostHandler);
