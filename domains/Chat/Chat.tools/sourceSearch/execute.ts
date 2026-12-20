import dedent from 'dedent';
import { Logger } from 'tslog';

import { assertNever } from '@app/utils/assertNever';
import { RAGService } from '@app/domains/RAG/RAG.service';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { SourceSearchToolOutputType } from './outputSchema';

const log = new Logger({ name: 'SourceSearchTool' });

type ExecuteParams = {
  query: string;
  workspaceId: WorkspaceId;

  sourceId?: SourceId;
  projectId?: ProjectId;
};

export const executeSourceSearchTool = async ({
  query,
  sourceId,
  projectId,
  workspaceId,
}: ExecuteParams): Promise<SourceSearchToolOutputType> => {
  try {
    log.info('Executing search_source tool', { query });

    const ragQuery = {
      query,
      workspaceId,
      topK: 5,
      metadataFilter: {
        sourceId,
        projectId,
      },
      includeMetadata: true,
      enableQueryRewriting: true,
      enableReranking: true,
    };

    const ragResult = await RAGService.query(ragQuery);

    log.info('RAG result', { ragResult });

    switch (ragResult.status) {
      case 'success':
        if (ragResult.results.length === 0) {
          return {
            status: 'no_results' as const,
            message: 'No relevant content found in the source for this query.',
          };
        }

        const formattedResults = ragResult.results
          .map(
            (result) => dedent`
              <title>${result.metadata.title || 'Document'}</title>
              <content>${result.content}</content>
            `
          )
          .join('\n');

        return {
          status: 'success' as const,
          results: dedent`
            <search_results>
              ${formattedResults}
            </search_results>
          `,
          count: ragResult.results.length,
        };

      case 'guardrail_blocked':
        log.info('RAG query was blocked by guardrails', {
          guardrailType: ragResult.result.type,
          violations: ragResult.result.status === 'blocked' ? ragResult.result.violations : [],
        });

        return {
          status: 'guardrail_blocked' as const,
          message:
            'This query cannot be processed due to safety guidelines. Please try rephrasing your question.',
        };

      default:
        return assertNever(ragResult);
    }
  } catch (error) {
    log.error('Search tool execution failed', { error });
    return {
      status: 'error' as const,
      message: 'Failed to search the source. Please try again.',
    };
  }
};
