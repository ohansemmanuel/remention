import { z } from 'zod';
import { Logger } from 'tslog';
import { WorkflowContext } from '@upstash/workflow';
import { createWorkflow } from '@upstash/workflow/nextjs';

import { MentionWithDataEnrichment } from '@app/domains/Mention/Mention.types/Mention';
import { BrightDataService } from '@app/domains/Mention/Mention.service/BrightDataService';
import { BrightDataMentionEnricher } from '@app/domains/Mention/Mention.fetchers/BrightDataMentionEnricher';

import { calculateEnrichmentStats } from '../utils/calculateEnrichmentStats';
import { createEnrichmentErrorResults } from '../utils/createEnrichmentErrorResults';
import { EnrichmentResult, EnrichmentWorkflowResponse } from '../types/workflow.types';
import { handlePotentialLargeDataResponse } from '../utils/handlePotentialLargeDataResponse';
import { retrievePotentialLargeDataResponse } from '../utils/retrievePotentialLargeDataResponse';

export const maxDuration = 300; // 5 minutes

const logger = new Logger({ name: 'enrich-mentions-brightdata' });

const supportedPlatforms = z.enum([
  'x',
  'bsky',
  'linkedin',
  'facebook',
  'instagram',
  'tiktok',
  'threads',
  'youtube',
]);

const requestPayloadSchema = z.object({
  platform: supportedPlatforms,
  mentions: z.union([
    z.object({
      type: z.literal('data'),
      data: z.array(
        z.object({
          id: z.string(),
          url: z.string(),
          text: z.string(),
          title: z.string(),
          author: z.string(),
          keyword: z.string(),
          timestamp: z.number().nullable(),
          platform: supportedPlatforms,
          relevance: z.object({
            reason: z.string(),
            rating: z.enum(['high', 'medium', 'low']),
            ratingScore: z.number(),
          }),
          isRead: z.boolean().optional(),
        })
      ),
    }),
    z.object({
      type: z.literal('url'),
      url: z.string(),
    }),
  ]),
  keywordId: z.string(),
  projectId: z.string(),
  workspaceId: z.string(),
});

type BrightDataEnrichmentResult = EnrichmentResult<MentionWithDataEnrichment>;

const enrichMentionsBrightDataWorkflowHandler = async (context: WorkflowContext) => {
  /**
   * Step 1: Validate payload and resolve mentions
   */
  const validatedPayload = await context.run('Validate payload and resolve mentions', async () => {
    logger.debug('Starting enrichMentionsBrightDataWorkflow', {
      payload: context.requestPayload,
      workflowRunId: context.workflowRunId,
    });

    const validationResult = requestPayloadSchema.safeParse(context.requestPayload);

    if (!validationResult.success) {
      logger.error('Invalid payload for enrichMentionsBrightDataWorkflow', {
        errors: validationResult.error.issues,
      });

      return null;
    }

    return validationResult.data;
  });

  if (!validatedPayload) {
    console.error('Invalid payload for enrichMentionsBrightDataWorkflow');

    await context.cancel();

    return {
      success: false,
      results: {
        type: 'data' as const,
        data: [],
      },
      stats: {
        total: 0,
        failed: 0,
        successful: 0,
        successRate: '0.0%',
      },
      meta: {
        platform: 'unknown',
        processingTime: 0,
      },
    };
  }

  /**
   * Step 2: Process BrightData enrichment and prepare final response
   */
  const processingStartTime = performance.now();

  const finalResponse = await context.run(
    'Process BrightData enrichment and prepare response',
    async (): Promise<EnrichmentWorkflowResponse<MentionWithDataEnrichment>> => {
      const mentions = await retrievePotentialLargeDataResponse(
        validatedPayload.mentions,
        'Validated mentions'
      );

      const { platform, keywordId } = validatedPayload;

      if (mentions.length === 0) {
        logger.info('No mentions to enrich');

        const emptyResults: BrightDataEnrichmentResult[] = [];

        return {
          success: true,
          results: {
            type: 'data',
            data: emptyResults,
          },
          stats: {
            total: 0,
            failed: 0,
            successful: 0,
            successRate: '0.0%',
          },
          meta: {
            platform: 'reddit',
            processingTime: Date.now(),
          },
        };
      }

      logger.info('Starting BrightData enrichment', {
        platform,
        keywordId,
        mentionCount: mentions.length,
      });

      if (!BrightDataService.isPlatformSupported(platform)) {
        logger.info(
          'BrightData enrichment not supported for platform, returning original mentions',
          {
            platform,
            keywordId,
          }
        );

        // Return original mentions as skipped enrichment results
        const skippedResults: BrightDataEnrichmentResult[] = mentions.map((mention) => ({
          success: false,
          originalMention: mention,
          error: `Platform ${platform} not supported by BrightData`,
        }));

        const stats = calculateEnrichmentStats(skippedResults);

        const resultsResponse = await handlePotentialLargeDataResponse(
          skippedResults,
          'Final BrightData enrichment results'
        );

        return {
          success: true,
          results: resultsResponse,
          stats,
          meta: {
            platform,
            keywordId,
            processingTime: Math.round(performance.now() - processingStartTime),
          },
        };
      }

      try {
        const enrichmentResults = await BrightDataMentionEnricher.enrichMentions(mentions);

        const stats = BrightDataMentionEnricher.getEnrichmentStats(enrichmentResults);

        logger.info('BrightData enrichment completed', {
          platform,
          keywordId,
          total: stats.total,
          failed: stats.failed,
          successful: stats.successful,
          successRate: `${stats.successRate.toFixed(1)}%`,
        });

        const calculatedStats = calculateEnrichmentStats(enrichmentResults);

        const resultsResponse = await handlePotentialLargeDataResponse(
          enrichmentResults,
          'Final BrightData enrichment results'
        );

        return {
          success: true,
          stats: calculatedStats,
          results: resultsResponse,
          meta: {
            platform,
            keywordId,
            processingTime: Math.round(performance.now() - processingStartTime),
          },
        };
      } catch (error) {
        console.error('BrightData enrichment failed completely, using original mentions', {
          platform,
          keywordId,
          error: error instanceof Error ? error.message : String(error),
        });

        // Return original mentions as failed enrichment results
        const failedResults = createEnrichmentErrorResults(
          mentions,
          error instanceof Error ? error.message : 'Unknown BrightData error'
        );

        const stats = calculateEnrichmentStats(failedResults);

        // Handle potentially large results for the final response
        const resultsResponse = await handlePotentialLargeDataResponse(
          failedResults,
          'Final BrightData enrichment results'
        );

        return {
          success: true,
          results: resultsResponse,
          stats,
          meta: {
            platform,
            keywordId,
            processingTime: Date.now(),
          },
        };
      }
    }
  );

  return finalResponse;
};

export const enrichMentionsBrightDataWorkflow = createWorkflow(
  enrichMentionsBrightDataWorkflowHandler
);
