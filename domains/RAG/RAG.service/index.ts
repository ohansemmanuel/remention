import { Logger } from 'tslog';

import { assertNever } from '@app/utils/assertNever';
import { isFeatureEnabled } from '@app/utils/features';
import { getWorkspaceVectorNamespace } from '@app/utils/vectorDB';
import { SourcesService } from '@app/domains/Sources/Sources.service';
import { ProjectService } from '@app/domains/Project/Project.service';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { RAGResponse, RAGResult, RAGQueryParams, RAGMetadataFilter } from '../RAG.types/RAGQuery';

import { Guardrails } from './Guardrails';
import { QueryRewriter } from './QueryRewriter';

const log = new Logger({ name: 'rag-service' });

export class RAGService {
  /**
   * Enhanced RAG Query
   * @see https://martinfowler.com/articles/gen-ai-patterns/
   *
   * Implements the complete RAG pipeline from the article:
   * 1. Input Guardrails
   * 2. Query Rewriting
   * 3. SKIPPED: Hybrid Retrieval (Vector + Keyword) - right now Upstash arguably does similar since we use a hybrid (dense + sparse) vector index
   * 4. TODO: Reranking
   * 5. Output Guardrails
   * 6. TODO: Evaluation Metrics
   */
  public static async query(params: RAGQueryParams): Promise<RAGResponse> {
    const startTime = Date.now();

    try {
      const {
        query,
        topK = 20,
        workspaceId,
        metadataFilter,
        threshold = 0.3,
        includeMetadata = true,
        maxQueryVariations = 3,
        enableGuardrails = false,
        enableQueryRewriting = true,
      } = params;

      /**
       * Knowledge sources are optional. Without them there is nothing to
       * search, so answer with no results instead of failing the caller.
       */
      if (!isFeatureEnabled('knowledgeSources')) {
        log.info('Knowledge sources are not configured, skipping RAG query', { workspaceId });

        return {
          query,
          results: [],
          status: 'success',
          processingTimeMs: Date.now() - startTime,
        };
      }

      log.info('Starting enhanced RAG query', {
        query,
        workspaceId,
        topK,
        threshold,
        enabledFeatures: {
          queryRewriting: enableQueryRewriting,
          guardrails: enableGuardrails,
        },
      });

      // Step 1: Input Guardrails
      let inputGuardrails;

      if (enableGuardrails) {
        inputGuardrails = await Guardrails.checkInputGuardrails(query);

        switch (inputGuardrails.status) {
          case 'passed':
            break;

          case 'blocked':
          case 'error':
            return {
              status: 'guardrail_blocked',
              result: inputGuardrails,
            } as const;

          default:
            assertNever(inputGuardrails);
        }
      }

      // Step 2: Query Rewriting
      let queryRewrite;

      let queries = [query];

      if (enableQueryRewriting) {
        // Build domain context from metadata filter
        const domainContext = await this.buildDomainContext(metadataFilter);

        queryRewrite = await QueryRewriter.rewriteQuery({
          originalQuery: query,
          maxVariations: maxQueryVariations,
          domainContext,
        });

        queries = [query, ...queryRewrite.rewrittenQueries];
      }

      const retrievedResults = await this.performVectorSearch({
        topK,
        queries,
        threshold,
        workspaceId,
        metadataFilter,
        includeMetadata,
      });

      const processingTimeMs = Date.now() - startTime;

      const response: RAGResponse = {
        query,
        status: 'success',
        results: retrievedResults,

        queryRewrite,
        inputGuardrails,
        processingTimeMs,
      };

      log.info('RAG query completed', {
        query,
        processingTimeMs,
        resultCount: retrievedResults.length,
      });

      return response;
    } catch (error) {
      log.error('Error in RAG query', { error, params });
      throw new Error(
        `RAG query failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Build domain context from metadata filter
   * Precedence: sourceId > title > projectId
   * Max 500 characters
   */
  private static async buildDomainContext(metadataFilter?: RAGMetadataFilter): Promise<string> {
    log.info('Building domain context', { metadataFilter });

    if (!metadataFilter) {
      return '';
    }

    try {
      // 1. Priority: sourceId - fetch source(s) and use title/description
      if (metadataFilter.sourceId) {
        const sourceIds = Array.isArray(metadataFilter.sourceId)
          ? metadataFilter.sourceId
          : [metadataFilter.sourceId];

        log.info('Building domain context', { sourceIds });

        const sourceContexts: string[] = [];

        // Limit to 3 sources to avoid long context
        for (const sourceId of sourceIds.slice(0, 3)) {
          const result = await SourcesService.getSourceDocuments(sourceId as SourceId, 3);

          switch (result.type) {
            case 'empty':
              log.warn('Source documents empty', { sourceId });
              break;

            case 'success': {
              const sources = result.data;

              log.info('Building domain context', {
                sources: sources.map((s) => s.title),
              });

              sources.forEach((source) => {
                switch (source.type) {
                  case 'website': {
                    let context = `
                    <source>
                      <title>${source.title}</title>
                      <summary>
                      ${source.summary}
                      </summary>
                    </source>`;

                    sourceContexts.push(context);
                    break;
                  }

                  case 'text': {
                    const context = `
                    <source>
                      <title>${source.title}</title>
                      <summary>
                      ${source.summary}
                      </summary>
                    </source>`;

                    sourceContexts.push(context);
                    break;
                  }

                  default:
                    return assertNever(source.type);
                }
              });
              break;
            }

            default:
              return assertNever(result);
          }
        }

        return sourceContexts.join('\n');
      }

      // 2. Second priority: title
      if (metadataFilter.title) {
        return this.truncateContext(`Related to: ${metadataFilter.title}`, 500);
      }

      // 3. Third priority: projectId
      if (metadataFilter.projectId) {
        const projectIds = Array.isArray(metadataFilter.projectId)
          ? metadataFilter.projectId
          : [metadataFilter.projectId];

        const projectContexts: string[] = [];

        // Limit to 2 projects to avoid long context
        for (const projectId of projectIds.slice(0, 2)) {
          const result = await ProjectService.getProjectById(projectId as ProjectId);

          switch (result.type) {
            case 'project_not_found':
              log.warn('Project not found', { projectId });
              break;

            case 'success': {
              const project = result.data;
              let context = `<project>
                <name>${project.name}</name>
                ${
                  project.description
                    ? `<description>${this.truncateContext(project.description, 240)}</description>`
                    : ''
                }
              </project>`;

              projectContexts.push(context);
              break;
            }

            default:
              return assertNever(result);
          }
        }

        return projectContexts.join('\n');
      }

      return '';
    } catch (error) {
      log.warn('Failed to build domain context', { error, metadataFilter });
      return '';
    }
  }

  /**
   * Truncate context to maximum length while preserving word boundaries
   */
  private static truncateContext(context: string, maxLength: number): string {
    if (context.length <= maxLength) {
      return context;
    }

    const truncated = context.substring(0, maxLength);
    const lastSpaceIndex = truncated.lastIndexOf(' ');

    return lastSpaceIndex > 0 ? truncated.substring(0, lastSpaceIndex) + '...' : truncated + '...';
  }

  /**
   * Build metadata filter string for Upstash Vector
   * Based on Upstash Vector documentation for metadata filtering
   */
  private static buildMetadataFilter(filter: RAGMetadataFilter): string {
    const conditions: string[] = [];

    if (filter.sourceId) {
      if (Array.isArray(filter.sourceId)) {
        const sourceIdValues = filter.sourceId.map((id) => `'${id}'`).join(', ');
        conditions.push(`sourceId IN (${sourceIdValues})`);
      } else {
        conditions.push(`sourceId = '${filter.sourceId}'`);
      }
    }

    if (filter.projectId) {
      if (Array.isArray(filter.projectId)) {
        const projectIdValues = filter.projectId.map((id) => `'${id}'`).join(', ');
        conditions.push(`projectId IN (${projectIdValues})`);
      } else {
        conditions.push(`projectId = '${filter.projectId}'`);
      }
    }

    if (filter.url) {
      if (Array.isArray(filter.url)) {
        const urlValues = filter.url.map((url) => `'${url}'`).join(', ');
        conditions.push(`url IN (${urlValues})`);
      } else {
        conditions.push(`url = '${filter.url}'`);
      }
    }

    if (filter.title) {
      conditions.push(`title CONTAINS '${filter.title}'`);
    }

    return conditions.join(' AND ');
  }

  /**
   * Performs searches for all query variations and combines results
   */
  private static async performVectorSearch(params: {
    queries: string[];
    workspaceId: WorkspaceId;
    topK: number;
    threshold: number;
    metadataFilter?: RAGMetadataFilter;
    includeMetadata: boolean;
  }): Promise<RAGResult[]> {
    const { queries, workspaceId, topK, threshold, metadataFilter, includeMetadata } = params;

    const namespace = getWorkspaceVectorNamespace(workspaceId);

    const queryOptions: {
      topK: number;
      includeMetadata: boolean;
      filter?: string;
    } = {
      topK: Math.ceil(topK * 1.5), // Get more results per query to ensure we have enough after combining
      includeMetadata,
    };

    if (metadataFilter) {
      queryOptions.filter = this.buildMetadataFilter(metadataFilter);
    }

    log.debug('Performing vector search for multiple queries', {
      queries,
      queryOptions,
      workspaceId,
    });

    const allResults: RAGResult[] = [];
    const seenDocuments = new Set<string>();

    for (const query of queries) {
      const vectorResults = await namespace.query<{
        url: string;
        sourceId: SourceId;
        title: string;
        projectId: ProjectId;
        summary: string;
      }>({
        data: query,
        includeData: true,
        ...queryOptions,
      });

      const processedResults = vectorResults
        .filter((result) => result.score >= threshold)
        .map((result) => {
          const content = `
         <content_extract>
          ${result.data}
         </content_extract>

         <metadata>
          <article_title>
            ${result.metadata?.title ?? 'No title'}
          </article_title>

          <article_summary>
            ${result.metadata?.summary ?? 'No summary'}
          </article_summary>
         </metadata>
        `;

          return {
            content: content,
            score: result.score,
            id: result.id.toString(),
            metadata: {
              url: result.metadata?.url || '',
              title: result.metadata?.title || '',
              summary: result.metadata?.summary || '',
              sourceId: (result.metadata?.sourceId || '') as SourceId,
              projectId: (result.metadata?.projectId || '') as ProjectId,
            },
          };
        });

      /**
       * Add results, avoiding duplicates (keep highest score for duplicates)
       */
      for (const result of processedResults) {
        if (!seenDocuments.has(result.id)) {
          seenDocuments.add(result.id);
          allResults.push(result);
        } else {
          /**
           * If we've seen this document before, keep the one with higher score
           */
          const existingIndex = allResults.findIndex((r) => r.id === result.id);
          if (existingIndex !== -1 && result.score > allResults[existingIndex].score) {
            allResults[existingIndex] = result;
          }
        }
      }
    }

    /**
     * Sort by score (highest first) and limit to topK
     */
    const finalResults = allResults.sort((a, b) => b.score - a.score).slice(0, topK);

    log.info(finalResults);

    log.debug('Combined vector search results', {
      totalQueries: queries.length,
      totalResults: allResults.length,
      finalResults: finalResults.length,
      topScore: finalResults[0]?.score || 0,
    });

    return finalResults;
  }

  /**
   * Get related documents based on content similarity
   */
  public static async getRelatedDocuments(params: {
    content: string;
    workspaceId: WorkspaceId;
    excludeId?: string;
    topK?: number;
    metadataFilter?: RAGMetadataFilter;
  }): Promise<RAGResponse> {
    const { content, excludeId, ...queryParams } = params;

    const results = await this.query({
      ...queryParams,
      query: content,
    });

    switch (results.status) {
      case 'guardrail_blocked':
        return results;

      case 'success':
        // Filter out the excluded document if provided
        if (excludeId) {
          results.results = results.results.filter((result) => result.id !== excludeId);
        }

        return results;

      default:
        return assertNever(results);
    }
  }

  /**
   * Semantic search across all documents in a workspace
   */
  public static async semanticSearch(params: {
    query: string;
    workspaceId: WorkspaceId;
    topK?: number;
    threshold?: number;
  }): Promise<RAGResponse> {
    return this.query({
      ...params,
      includeMetadata: true,
    });
  }

  /**
   * Search within specific sources
   */
  public static async searchInSources(params: {
    query: string;
    workspaceId: WorkspaceId;
    sourceIds: SourceId[];
    topK?: number;
    threshold?: number;
  }): Promise<RAGResponse> {
    return this.query({
      ...params,
      metadataFilter: {
        sourceId: params.sourceIds,
      },
    });
  }

  /**
   * Search within specific projects
   */
  public static async searchInProjects(params: {
    query: string;
    workspaceId: WorkspaceId;
    projectIds: ProjectId[];
    topK?: number;
    threshold?: number;
  }): Promise<RAGResponse> {
    return this.query({
      ...params,
      metadataFilter: {
        projectId: params.projectIds,
      },
    });
  }
}
