import { z } from 'zod';
import { tool } from 'ai';
import { Logger } from 'tslog';

import { assertNever } from '@app/utils/assertNever';
import { RAGService } from '@app/domains/RAG/RAG.service';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

const log = new Logger({ name: 'SourceSearchTool' });

type Params = {
  workspaceId: WorkspaceId;
  selectedSourceIds: SourceId[];
};

/**
 * AI SDK tool that searches the user's selected sources with RAG
 * (Retrieval-Augmented Generation) to find relevant information from their
 * knowledge base.
 */
export const getDocumentSearchTool = ({ workspaceId, selectedSourceIds }: Params) =>
  tool({
    description:
      "Search through the user's selected documents to find relevant information. Formulate specific queries to find information that relates to your task. You can make multiple searches with different queries to gather comprehensive information.",
    inputSchema: z.object({
      query: z
        .string()
        .min(1)
        .describe("A specific search query to find relevant information from the user's documents"),
    }),
    outputSchema: z.string(),
    execute: async (input) => {
      log.info('Source search query:', { query: input.query });

      try {
        const ragResponse = await RAGService.searchInSources({
          workspaceId,
          threshold: 0.3,
          query: input.query,
          sourceIds: selectedSourceIds,
        });

        switch (ragResponse.status) {
          case 'success': {
            log.info('Source search successful', {
              resultCount: ragResponse.results.length,
              query: input.query,
            });

            return ragResponse.results.length > 0
              ? `
            <search_results>
              ${ragResponse.results
                .map(
                  (result) => `
                <result>
                    ${result.content}
                </result>
              `
                )
                .join('\n')}
            </search_results>
            `
              : `<search_results>
              No results found
            </search_results>`;
          }

          case 'guardrail_blocked': {
            log.warn('Source search blocked by guardrails', { result: ragResponse.result });

            return `<search_results>
             No results found
            </search_results>`;
          }

          default: {
            return assertNever(ragResponse);
          }
        }
      } catch (error) {
        log.error('Error searching sources', { error });

        return `<search_results>
          No results found
        </search_results>`;
      }
    },
  });
