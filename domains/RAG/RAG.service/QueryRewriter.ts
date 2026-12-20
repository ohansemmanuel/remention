import { z } from 'zod';
import dedent from 'dedent';
import { Logger } from 'tslog';
import { generateObject } from 'ai';

import { getModel } from '@app/utils/ai/models';

import { QueryRewriteResult } from '../RAG.types/RAGQuery';

const log = new Logger({ name: 'query-rewriter' });

const variationsSchema = z.object({
  variations: z.array(z.string()),
});

export class QueryRewriter {
  /**
   * Query Rewriting Pattern
   * @see https://martinfowler.com/articles/gen-ai-patterns/
   *
   * "Use an LLM to create several alternative formulations of a query
   * and search with all the alternatives"
   *
   * This helps overcome the limitation where a single query formulation
   * might miss relevant documents that use different terminology or phrasings.
   */
  public static async rewriteQuery(params: {
    originalQuery: string;
    maxVariations?: number;
    domainContext?: string;
  }): Promise<QueryRewriteResult> {
    const startTime = Date.now();

    const { originalQuery, maxVariations = 3, domainContext = '' } = params;

    try {
      log.info('Starting query rewriting', { originalQuery, maxVariations, domainContext });

      const { object: result } = await generateObject({
        model: getModel('fast'),
        schema: variationsSchema,
        temperature: 0.7,
        prompt: dedent`
              Given a search query, create ${maxVariations} alternative formulations that would help find the same information using different phrasings, synonyms, and perspectives.

              ${
                domainContext
                  ? ` The following domain context contains information about the documents that will be searched during retrieval. 
                  
                  Use this context to generate query variations that are more likely to match the terminology, concepts in these documents.

                <document_context>
                  ${domainContext}
                </document_context>`
                  : ''
              }
              <original_query>
              ${originalQuery}
              </original_query>

              Generate ${maxVariations} alternative query formulations.
            `,
        system: dedent`
             <role>You are a specialized query reformulation assistant focused on improving information retrieval through semantic diversity. 
             
             Given a search query, you create alternative formulations that would help find the same information using different phrasings, synonyms, and perspectives.
             </role>
              
              <rules>
              1. Maintain the original intent and scope
              2. Use synonyms and alternative phrasings
              3. Vary the question structure (e.g., "how to X" vs "X implementation")
              4. Consider different levels of technical detail
              5. Each variation should be substantially different but semantically equivalent
              </rules>
              
              <response_format>
              {
                "variations": [
                  "query1",
                  "query2",
                  "query3"
                ]
              }
              </response_format>
              `,
      });

      const processingTimeMs = Date.now() - startTime;

      const response = {
        originalQuery,
        processingTimeMs,
        rewrittenQueries: result.variations,
      };

      log.info('Query rewriting completed', response);

      return response;
    } catch (error) {
      console.error(error);
      log.error('Query rewriting failed', { error, originalQuery });

      // Fallback: return the original query if rewriting fails
      return {
        originalQuery,
        rewrittenQueries: [originalQuery],
        processingTimeMs: Date.now() - startTime,
      };
    }
  }

  /**
   * Contextual query rewriting based on user's previous queries or domain
   */
  public static async contextualRewrite(params: {
    originalQuery: string;
    previousQueries?: string[];
    userContext?: Record<string, any>;
    maxVariations?: number;
  }): Promise<QueryRewriteResult> {
    const { originalQuery, previousQueries = [], userContext = {}, maxVariations = 3 } = params;

    const startTime = Date.now();

    try {
      const contextPrompt =
        previousQueries.length > 0
          ? `<previousQueries>
              ${previousQueries.slice(-3).join('\n')}
            </previousQueries>`
          : 'No previous query context';

      const userContextPrompt =
        Object.keys(userContext).length > 0
          ? `<userContext>
            ${JSON.stringify(userContext)}
          </userContext>`
          : 'No user context';

      const context = `${contextPrompt}\n${userContextPrompt}`;

      const { object: result } = await generateObject({
        model: getModel('fast'),
        schema: variationsSchema,
        temperature: 0.7,
        prompt: dedent`
                You are creating contextual query variations for a knowledge retrieval system.

                <context>
                ${context}
                </context>

                <original_query>
                ${originalQuery}
                </original_query>

                Create ${maxVariations} variations that:
                1. Consider the conversation context and user's likely intent
                2. Use different terminology while preserving meaning
                3. Vary complexity and specificity levels
                4. Build upon or relate to previous queries if relevant

                Generate ${maxVariations} contextually-aware query variations:
            `,
        system: dedent`<role>You are a specialized query reformulation assistant focused on improving information retrieval through semantic diversity.
              </role>
              
              <response_format>
              Format your response as an object with the following fields:
              - variations: An array of ${maxVariations} contextually-aware query variations.

                <example_valid_output>
                {
                  "variations": [
                    "query1",
                    "query2",
                    "query3"
                  ]
                }
                </example_valid_output>
              </response_format>`,
      });

      const processingTimeMs = Date.now() - startTime;

      return {
        originalQuery,
        processingTimeMs,
        rewrittenQueries: result.variations,
      };
    } catch (error) {
      log.error('Contextual query rewriting failed', { error, originalQuery });

      return {
        originalQuery,
        rewrittenQueries: [originalQuery],
        processingTimeMs: Date.now() - startTime,
      };
    }
  }
}
