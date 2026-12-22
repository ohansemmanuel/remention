import { z } from 'zod';
import { Logger } from 'tslog';
import { format, fromUnixTime } from 'date-fns';
import { Timestamp } from 'firebase-admin/firestore';
import { createWorkflow } from '@upstash/workflow/nextjs';
import { Client, WorkflowContext } from '@upstash/workflow';

import {
  EnrichedMentionDTO,
  MentionWithRelevance,
} from '@app/domains/Mention/Mention.types/Mention';
import { getAppUrl } from '@app/constants/app';
import { assertNever } from '@app/utils/assertNever';
import { isFeatureEnabled } from '@app/utils/features';
import { workflowTempStore } from '@app/utils/workflowTempStore';
import { MentionService } from '@app/domains/Mention/Mention.service';
import { ProjectService } from '@app/domains/Project/Project.service';
import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { enrichRedditPostsWorkflow } from '@app/workflows/enrichRedditPostsWorkflow';
import { fetchMentionsWithCredits } from '@app/domains/Mention/Mention.fetchers/fetchMentionsWithCredits';
import { filterAlreadyStoredMentions } from '@app/domains/Mention/Mention.service/filterAlreadyStoredMentions';
import { canScheduleNextTask } from '@app/domains/Mention/Mention.utils/canScheduleNextTask';
import { enrichMentionsBrightDataWorkflow } from '@app/workflows/enrichMentionsBrightDataWorkflow';
import { KeywordProcessingStatusDTO } from '@app/domains/Keyword/Keyword.types/KeywordProcessingStatus';
import { WorkflowManagementService } from '@app/domains/Automations/Automation.service/WorkflowManagementService';
import { getMentionsSubsequentProcessingTime } from '@app/domains/Mention/Mention.utils/getMentionsSubsequentProcessingTime';
import { enrichMentionsAgentWithCredits } from '@app/domains/Mention/Mention.enrichers/enrichMentionsAgentWithCredits';
import { InsufficientCreditsError } from '@app/domains/Credits/Credits.errors/InsufficientCreditsError';
import {
  getAiProviderAuthErrorStatus,
  getAiProviderAuthErrorMessage,
} from '@app/utils/ai/aiProviderAuthError';

import {
  SupportedEnrichmentPlatform,
  EnrichmentWorkflowResponse,
  PlatformEnrichmentPreparation,
} from '../types/workflow.types';
import { getEnrichmentFeature, getEnrichmentWorkflow } from './getEnrichmentWorkflow';
import { mapMentionDetailsToEnrichedMentionDTO } from './mapMentionDetailsToEnrichedMentionDTO';

import { retrievePotentialLargeDataResponse } from '../utils/retrievePotentialLargeDataResponse';
import { handlePotentialLargeDataResponse } from '../utils/handlePotentialLargeDataResponse';

type InvokeEnrichmentWorkflowOptions = {
  workflow: typeof enrichRedditPostsWorkflow | typeof enrichMentionsBrightDataWorkflow;
  body: {
    platform: SupportedEnrichmentPlatform;
    keywordId: string;
    projectId: string;
    workspaceId: string;
    mentions: { type: 'data'; data: MentionWithRelevance[] } | { type: 'url'; url: string };
  };
  retries?: number;
  flowControl?: {
    key: string;
    rate: number;
    parallelism?: number;
    period?: number | `${bigint}s` | `${bigint}m` | `${bigint}h` | `${bigint}d`;
  };
  workflowRunId?: string;
};

type AiEnrichmentMeta = {
  totalEnrichedMentions: number;
  cleanEnrichedMentions: number;
  platform: string;
  keywordId: string;
  relevanceCounts: Record<string, number>;
  /**
   * Rating skipped this cycle: not enough credits
   */
  creditLimited?: boolean;
  /**
   * Rating skipped this cycle: the AI provider rejected the API key (401 or 403)
   */
  aiProviderErrorStatus?: number;
};

export const maxDuration = 300; // 5 minutes

const logger = new Logger({ name: 'process-mentions' });

const taskPayloadSchema = z.object({
  type: z.enum(['fetch_and_process_keyword_mentions', 'subsequent_keyword_task']),
  keywordId: z.string().min(1),
  projectId: z.string().min(1),
  workspaceId: z.string().min(1),
  platform: z.enum([
    'x',
    'bsky',
    'reddit',
    'threads',
    'linkedin',
    'facebook',
    'instagram',
    'tiktok',
    'youtube',
  ]),
  skipScheduling: z.boolean().optional(),
});

const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

const processMentionsWorkflowHandler = async (context: WorkflowContext) => {
  /**
   * Step 1: Validate payload and fetch initial data
   */
  const initialData = await context.run('Validate and fetch initial data', async () => {
    logger.debug('Starting processMentionsWorkflow', {
      payload: context.requestPayload,
      workflowRunId: context.workflowRunId,
    });

    const validationResult = taskPayloadSchema.safeParse(context.requestPayload);

    if (!validationResult.success) {
      console.error('Invalid processMentionsWorkflow payload', {
        errors: validationResult.error.issues,
      });

      return null;
    }

    const payload = validationResult.data;
    const keywordId = payload.keywordId as KeywordId;
    const projectId = payload.projectId as ProjectId;

    const [keywordResult, projectResult, processingStatusResult] = await Promise.all([
      KeywordService.getKeyword(keywordId),
      ProjectService.getProjectById(projectId),
      KeywordService.getKeywordProcessingStatus(keywordId),
    ]);

    if (keywordResult.type === 'not_found') {
      console.error('Keyword not found', { keywordId: payload.keywordId });
      return null;
    }

    if (projectResult.type === 'project_not_found') {
      console.error('Project not found', { projectId: payload.projectId });
      return null;
    }

    const isInitialRun = payload.type === 'fetch_and_process_keyword_mentions';

    logger.info(isInitialRun ? 'Initial run' : 'Subsequent run', {
      keywordId: payload.keywordId,
      platform: payload.platform,
    });

    // One-shot runs (e.g. credit top-ups) skip tracking so they don't
    // cancel the existing sleeping workflow chain via cancelExistingWorkflow.
    if (!payload.skipScheduling) {
      await WorkflowManagementService.saveActiveWorkflow({
        taskType: payload.type,
        workflowUrl: context.url,
        platform: payload.platform,
        keywordId: keywordResult.data.id,
        projectId: projectResult.data.id,
        workflowType: 'keyword_mentions',
        workflowRunId: context.workflowRunId,
        workspaceId: payload.workspaceId as WorkspaceId,
      });
    }

    return {
      payload,
      isInitialRun,
      keyword: keywordResult.data,
      project: projectResult.data,
      processingStatus: processingStatusResult,
    };
  });

  if (!initialData) {
    console.error('Initial processMentionsWorkflow data validation failed, cancelling workflow');
    await context.cancel();

    return { type: 'cancel', msg: 'Initial processMentionsWorkflow data validation failed' };
  }

  const { payload, keyword, project, processingStatus, isInitialRun } = initialData;

  /**
   * Step 2: Fetch mentions with credit checking
   */
  const fetchMentionsResponse = await context.run('Fetch mentions', async () => {
    logger.info('Fetching mentions with credit check', {
      keywordId: payload.keywordId,
      keywordValue: keyword.value,
      platform: payload.platform,
    });

    try {
      // Fetch mentions with credit checking
      const {
        mentions: fetchedMentions,
        creditsUsed,
        limitedByCredits,
      } = await fetchMentionsWithCredits({
        keyword,
        platform: payload.platform,
        isInitialRun,
        workspaceId: project.workspaceId,
        projectId: project.id,
        bskyAgent: null,
      });

      /**
       * Follow-up runs search a window that overlaps the previous run: skip posts
       * already stored so they aren't rated, enriched and stored twice
       */
      const results = isInitialRun
        ? fetchedMentions
        : await filterAlreadyStoredMentions({
            mentions: fetchedMentions,
            keywordId: keyword.id,
            platform: payload.platform,
          });

      console.info('Fetched mentions', {
        platform: payload.platform,
        keywordId: payload.keywordId,
        count: results.length,
        creditsUsed,
        limitedByCredits,
      });

      const response = await handlePotentialLargeDataResponse(results, 'Fetch mentions');

      return {
        ...response,
        meta: {
          isInitialRun,
          total: results.length,
          platform: payload.platform,
          keywordId: payload.keywordId,
          creditsUsed,
          limitedByCredits,
        },
      };
    } catch (error) {
      if (error instanceof InsufficientCreditsError) {
        logger.warn('Insufficient credits for mention fetch — skipping this cycle', {
          keywordId: payload.keywordId,
          platform: payload.platform,
          workspaceId: project.workspaceId,
          creditsNeeded: error.creditsNeeded,
          creditsAvailable: error.creditsAvailable,
        });

        // Return empty mentions so the workflow continues through
        // all remaining steps and still schedules the next run.
        // When credits replenish (e.g. next billing cycle), the
        // next scheduled run will pick up mentions normally.
        const response = await handlePotentialLargeDataResponse([], 'Fetch mentions');

        return {
          ...response,
          meta: {
            isInitialRun,
            total: 0,
            platform: payload.platform,
            keywordId: payload.keywordId,
            creditsUsed: 0,
            limitedByCredits: true,
          },
        };
      }

      throw error;
    }
  });

  /**
   * Step 3: Enrich mentions with AI
   */
  const aiEnrichmentResponse = await context.run('Enrich mentions with AI', async () => {
    const mentions = await retrievePotentialLargeDataResponse(
      fetchMentionsResponse,
      'Fetch mentions'
    );

    /**
     * Skips rating for this cycle without failing the step: the workflow stores
     * nothing, still schedules the next run, and rating resumes once the cause is fixed
     */
    const skipRatingThisCycle = async (
      reason: Pick<AiEnrichmentMeta, 'creditLimited' | 'aiProviderErrorStatus'>
    ) => {
      const response = await handlePotentialLargeDataResponse([], 'Enrich mentions with AI');
      const meta: AiEnrichmentMeta = {
        totalEnrichedMentions: 0,
        cleanEnrichedMentions: 0,
        platform: payload.platform,
        keywordId: payload.keywordId,
        relevanceCounts: { high: 0, medium: 0, low: 0 },
        ...reason,
      };

      return { ...response, meta };
    };

    try {
      // Use credit-aware enrichment
      const enriched = await enrichMentionsAgentWithCredits({
        mentions,
        keyword,
        project,
        workspaceId: project.workspaceId,
      });

      const cleanEnrichedMentions = enriched.filter(
        (mention) => Object.keys(mention.relevance).length > 0
      );

      // Add relevance count logging
      const relevanceCounts = cleanEnrichedMentions.reduce(
        (acc, mention) => {
          acc[mention.relevance.rating] += 1;
          return acc;
        },
        { high: 0, medium: 0, low: 0 } as Record<string, number>
      );

      console.info('Mention relevance breakdown', {
        totalEnrichedMentions: enriched.length,
        cleanEnrichedMentions: cleanEnrichedMentions.length,
        platform: payload.platform,
        keywordId: payload.keywordId,
        relevanceCounts,
      });

      const response = await handlePotentialLargeDataResponse(
        cleanEnrichedMentions,
        'Enrich mentions with AI'
      );
      const meta: AiEnrichmentMeta = {
        totalEnrichedMentions: enriched.length,
        cleanEnrichedMentions: cleanEnrichedMentions.length,
        platform: payload.platform,
        keywordId: payload.keywordId,
        relevanceCounts,
      };

      return { ...response, meta };
    } catch (error) {
      if (error instanceof InsufficientCreditsError) {
        logger.warn('Insufficient credits for mention enrichment — skipping this cycle', {
          keywordId: payload.keywordId,
          platform: payload.platform,
          workspaceId: project.workspaceId,
          creditsNeeded: error.creditsNeeded,
          creditsAvailable: error.creditsAvailable,
        });

        return skipRatingThisCycle({ creditLimited: true });
      }

      /**
       * A rejected API key fails every retry the same way. Skip instead of failing
       * the step, so QStash doesn't retry it and the keyword keeps its schedule
       */
      const aiProviderErrorStatus = getAiProviderAuthErrorStatus(error);

      if (aiProviderErrorStatus) {
        logger.error(getAiProviderAuthErrorMessage(aiProviderErrorStatus), {
          keywordId: payload.keywordId,
          platform: payload.platform,
        });

        return skipRatingThisCycle({ aiProviderErrorStatus });
      }

      throw error;
    }
  });

  /**
   * Step 4: Route to platform-specific enrichment workflow
   */
  const platformEnrichmentResponse = await context.run(
    'Prepare platform enrichment routing',
    async (): Promise<
      { type: 'data'; data: PlatformEnrichmentPreparation } | { type: 'url'; url: string }
    > => {
      const mentions = await retrievePotentialLargeDataResponse(
        aiEnrichmentResponse,
        'Enrich mentions with AI'
      );

      const skipEnrichment = () => {
        const preparation: PlatformEnrichmentPreparation = {
          type: 'skip_enrichment',
          allMentions: mentions,
          mentionsToEnrich: null,
          meta: { totalMentionsToEnrich: mentions.length, totalMentionsSkipped: mentions.length },
        };

        return handlePotentialLargeDataResponse(preparation, 'Prepare platform enrichment routing');
      };

      if (mentions.length === 0) {
        return skipEnrichment();
      }

      const enrichmentFeature = getEnrichmentFeature(payload.platform);

      if (!isFeatureEnabled(enrichmentFeature)) {
        logger.info('Platform enrichment is not configured, storing mentions as they are', {
          enrichmentFeature,
          platform: payload.platform,
          keywordId: payload.keywordId,
        });

        return skipEnrichment();
      }

      /**
       * Filter for high and medium relevance mentions for platform enrichment
       * We only enrich high and medium relevance mentions
       */
      const highAndMediumRelevanceMentions = mentions.filter(
        (mention) => mention.relevance.rating === 'high' || mention.relevance.rating === 'medium'
      );

      if (highAndMediumRelevanceMentions.length === 0) {
        logger.info('No high/medium relevance mentions for platform enrichment', {
          platform: payload.platform,
          keywordId: payload.keywordId,
        });

        return skipEnrichment();
      }

      logger.info('Preparing platform-specific enrichment', {
        platform: payload.platform,
        keywordId: payload.keywordId,
        mentionCount: mentions.length,
        highMediumCount: highAndMediumRelevanceMentions.length,
      });

      const preparation: PlatformEnrichmentPreparation = {
        type: 'enrich',
        allMentions: mentions,
        mentionsToEnrich: highAndMediumRelevanceMentions,
        meta: {
          totalMentionsToEnrich: highAndMediumRelevanceMentions.length,
          totalMentionsSkipped: mentions.length - highAndMediumRelevanceMentions.length,
        },
      };

      return handlePotentialLargeDataResponse(preparation, 'Prepare platform enrichment routing');
    }
  );

  /**
   * Dynamic platform-specific enrichment workflow routing using context.invoke
   */
  let platformCallResult: {
    body: EnrichmentWorkflowResponse;
    isFailed?: boolean;
    isCanceled?: boolean;
  } | null = null;

  const platformEnrichmentData = await retrievePotentialLargeDataResponse(
    platformEnrichmentResponse,
    'Prepare platform enrichment routing'
  );

  switch (platformEnrichmentData.type) {
    case 'enrich': {
      const mentionsForEnrichment = await handlePotentialLargeDataResponse(
        platformEnrichmentData.mentionsToEnrich,
        'Mentions for platform enrichment'
      );

      const invokeOptions: InvokeEnrichmentWorkflowOptions = {
        workflow: getEnrichmentWorkflow(payload.platform),
        body: {
          platform: payload.platform,
          keywordId: payload.keywordId,
          projectId: payload.projectId,
          workspaceId: payload.workspaceId,
          mentions: mentionsForEnrichment,
        },
        retries: 3,
      };

      /**
       * Add flow control for Reddit (30 requests per minute)
       * The suggested rate limit for the Reddit APP is 100 requests per minute
       * We're using 30 to be safe and cater to other workflows such as Reddit automations
       */
      if (payload.platform === 'reddit') {
        invokeOptions.flowControl = {
          rate: 30,
          key: 'reddit-enrichment',
          period: '1m' as const,
        };
      }

      platformCallResult = await context.invoke('platform-enrichment', invokeOptions);
      break;
    }

    case 'skip_enrichment':
      break;

    default:
      return assertNever(platformEnrichmentData);
  }

  /**
   * Step 5: Process platform enrichment results
   */
  const enrichmentResponse = await context.run('Process platform enrichment results', async () => {
    switch (platformEnrichmentData.type) {
      case 'skip_enrichment': {
        const response = await handlePotentialLargeDataResponse(
          platformEnrichmentData.allMentions,
          'Platform enrichment (no suitable mentions)'
        );

        return { ...response, meta: platformEnrichmentData.meta };
      }

      case 'enrich': {
        try {
          // Extract response body from context.call result
          const resultData = platformCallResult?.body;

          if (!resultData) {
            throw new Error(`No platform enrichment results for ${payload.platform}`);
          }

          // Resolve enrichment results from either direct data or URL reference
          let enrichmentResults;

          if (Array.isArray(resultData.results)) {
            // Direct array case
            enrichmentResults = resultData.results;
          } else {
            // Data object or URL reference case
            enrichmentResults = await retrievePotentialLargeDataResponse(
              resultData.results,
              'Platform enrichment results'
            );
          }

          // Return enriched mentions, falling back to original if enrichment failed
          const data = enrichmentResults.map((result) => {
            if (result.success && result.enrichedMention) {
              return result.enrichedMention;
            }

            logger.warn('Platform enrichment failed for mention, defaulting to original', {
              platform: result.originalMention.platform,
              url: result.originalMention.url,
              error: result.error,
            });

            return result.originalMention;
          });

          // Add low relevance mentions that weren't enriched
          const enrichedMentionIds = new Set(enrichmentResults.map((r) => r.originalMention.id));

          const lowRelevanceMentions = platformEnrichmentData.allMentions.filter(
            (m: { relevance: { rating: string }; id: string }) =>
              m.relevance.rating === 'low' && !enrichedMentionIds.has(m.id)
          );

          const allMentions = [...data, ...lowRelevanceMentions];

          const response = await handlePotentialLargeDataResponse(
            allMentions,
            'Platform enrichment (successful)'
          );

          const successful = enrichmentResults.filter((r) => r.success).length;
          const failed = enrichmentResults.filter((r) => !r.success).length;

          return {
            ...response,
            meta: {
              ...platformEnrichmentData.meta,
              enrichmentResults: {
                successful,
                failed,
                platform: payload.platform,
                keywordId: payload.keywordId,
                total: enrichmentResults.length,
                successRate: `${((successful / enrichmentResults.length) * 100).toFixed(1)}%`,
              },
            },
          };
        } catch (error) {
          logger.error('Platform enrichment failed completely', {
            platform: payload.platform,
            keywordId: payload.keywordId,
            error: error instanceof Error ? error.message : String(error),
          });

          // Return original mentions if enrichment fails completely
          const response = await handlePotentialLargeDataResponse(
            platformEnrichmentData.allMentions,
            'Platform enrichment (failed)'
          );

          return {
            ...response,
            meta: {
              ...platformEnrichmentData.meta,
              enrichmentResults: {
                successful: 0,
                successRate: '0.0%',
                platform: payload.platform,
                keywordId: payload.keywordId,
                total: platformEnrichmentData.allMentions.length,
                failed: platformEnrichmentData.allMentions.length,
              },
            },
          };
        }
      }

      default:
        return assertNever(platformEnrichmentData);
    }
  });

  /**
   * Step 6: Store mentions and update processing status
   */
  await context.run('Store mentions and update status', async () => {
    const aiEnrichedMentions = await retrievePotentialLargeDataResponse(
      aiEnrichmentResponse,
      'Enrich mentions with AI'
    );

    const platformEnrichedMentions = await retrievePotentialLargeDataResponse(
      enrichmentResponse,
      'Platform enrichment results'
    );

    const platformEnrichedMentionIds = new Set(platformEnrichedMentions.map((m) => m.id));

    const lowRelevanceMentions = aiEnrichedMentions.filter(
      (m) => m.relevance.rating === 'low' && !platformEnrichedMentionIds.has(m.id)
    );

    // Merge high/medium mentions (with platform enrichment) and low mentions (AI-only)
    const enrichedMentions = [...platformEnrichedMentions, ...lowRelevanceMentions];

    const mentionsDTO: EnrichedMentionDTO[] = enrichedMentions.map((mention) =>
      mapMentionDetailsToEnrichedMentionDTO({
        keyword,
        result: mention,
        // TODO: we can eventually remove this casting once we totally migrate to the new workflow (after Aug 5, 2025)
        relevance: (mention as MentionWithRelevance).relevance,
      })
    );

    logger.debug('Storing mentions', {
      platform: payload.platform,
      keywordId: payload.keywordId,
      count: mentionsDTO.length,
    });

    // Batch create mentions
    await MentionService.batchCreateMentions(mentionsDTO);

    const wasCreditLimited =
      fetchMentionsResponse.meta.limitedByCredits === true ||
      aiEnrichmentResponse.meta.creditLimited === true;

    // Shown on the mentions page while the AI provider rejects the API key
    const aiProviderErrorStatus = aiEnrichmentResponse.meta.aiProviderErrorStatus ?? null;

    if ((keyword.aiProviderErrorStatus ?? null) !== aiProviderErrorStatus) {
      await KeywordService.updateKeywordFields(keyword.id, { aiProviderErrorStatus });
    }

    // Update processing status
    switch (processingStatus.type) {
      case 'not_found': {
        /**
         * This is a fresh keyword. First task run.
         * Create the keyword processing status
         */
        const processingDTO: KeywordProcessingStatusDTO = {
          id: keyword.id,
          createdAt: Timestamp.now(),
          lastCompletedAt: Timestamp.now(),
        };

        await KeywordService.upsertKeywordProcessingStatus(keyword.id, processingDTO);

        await Promise.all([
          KeywordService.updateKeywordFields(keyword.id, { agentsAtWork: true }),
          KeywordService.setCreditLimitedPlatform(keyword.id, payload.platform, wasCreditLimited),
        ]);

        break;
      }

      case 'success': {
        const updatedDTO: Partial<KeywordProcessingStatusDTO> = {
          lastCompletedAt: Timestamp.now(),
        };

        if (!keyword.agentsAtWork) {
          /**
           * Set agentsAtWork to true - this could happen e.g., on subscription reactivation
           * or if the keyword was manually set to be processed
           */
          await KeywordService.updateKeywordFields(keyword.id, {
            agentsAtWork: true,
          });
        }

        await KeywordService.setCreditLimitedPlatform(
          keyword.id,
          payload.platform,
          wasCreditLimited
        );

        /**
         * Subsequent task runs. Simply update the last completed timestamp
         */
        await KeywordService.upsertKeywordProcessingStatus(keyword.id, updatedDTO);
        break;
      }

      default:
        return assertNever(processingStatus);
    }

    console.info('Successfully processed mentions', {
      keywordId: payload.keywordId,
      count: mentionsDTO.length,
      wasCreditLimited,
    });

    return {
      mentionsStored: mentionsDTO.length,
      keywordId: payload.keywordId,
    };
  });

  /**
   * Step 7: Schedule next task and cleanup workflow tracking
   */
  const { data: scheduleNextTaskData } = await context.run('Schedule next task', async () => {
    const cleanupPromises: Promise<void>[] = [];

    const responsesToCleanup = [fetchMentionsResponse, aiEnrichmentResponse, enrichmentResponse];

    responsesToCleanup.forEach((response, index) => {
      if (response.type === 'url') {
        const stepName = [
          'Fetch mentions',
          'Enrich mentions with AI',
          'Enrich mentions with Bright Data',
        ][index];

        cleanupPromises.push(
          workflowTempStore.deleteQuietly(response.url, {
            stepName,
            keywordId: payload.keywordId,
            platform: payload.platform,
          })
        );
      }
    });

    if (cleanupPromises.length > 0) {
      await Promise.all(cleanupPromises);

      logger.info('Completed cleanup of temporary R2 files', {
        keywordId: payload.keywordId,
        platform: payload.platform,
        cleanedFiles: cleanupPromises.length,
      });
    } else {
      logger.info('No temporary R2 files to cleanup', {
        keywordId: payload.keywordId,
        platform: payload.platform,
      });
    }

    /**
     * One-shot runs (e.g. credit top-up retriggers) must not schedule the
     * next run — the original workflow chain already handles scheduling.
     * Because we skipped saveActiveWorkflow in Step 1, there's no tracking
     * entry to clean up here either.
     */
    if (payload.skipScheduling) {
      logger.info('One-shot workflow complete — skipping scheduling', {
        keywordId: keyword.id,
        platform: payload.platform,
      });

      return {
        data: { shouldScheduleNextTask: false },
        meta: { keywordId: keyword.id },
      };
    }

    /** Proceed with scheduling next task */
    const shouldScheduleNextTask = await canScheduleNextTask(keyword.id, payload.platform);

    if (shouldScheduleNextTask) {
      const scheduleTime = getMentionsSubsequentProcessingTime(payload.platform);

      return {
        data: {
          scheduleTime,
          shouldScheduleNextTask,
        },
        meta: {
          keywordId: keyword.id,
        },
      };
    }

    console.info(
      'Will not schedule next task. Updating keyword to indicate agents are not at work',
      {
        keywordId: payload.keywordId,
      }
    );

    /**
     * Update the keyword to indicate agents are no longer working on this keyword
     */
    await KeywordService.updateKeywordFields(keyword.id, {
      agentsAtWork: false,
    });

    /**
     * Remove workflow tracking since we're done
     */
    await WorkflowManagementService.removeKeywordMentionsWorkflowTracking(
      payload.platform,
      keyword.id
    );

    return {
      data: {
        shouldScheduleNextTask,
      },
      meta: {
        keywordId: keyword.id,
      },
    };
  });

  /**
   * Step 8: Schedule next task if needed
   */
  if (scheduleNextTaskData.shouldScheduleNextTask && scheduleNextTaskData.scheduleTime) {
    await context.sleepUntil('wait-for-next-run', fromUnixTime(scheduleNextTaskData.scheduleTime));

    await context.run('Retrigger workflow', async () => {
      const API_ENDPOINT = getAppUrl();

      const workflowUrl = `${API_ENDPOINT}/api/app-workflows/process-mentions`;

      await upstashWorkflowClient.trigger({
        url: workflowUrl,
        body: {
          ...payload,
          type: 'subsequent_keyword_task',
        },
        retries: 3,
      });

      const readableScheduleTime = format(
        fromUnixTime(scheduleNextTaskData.scheduleTime),
        "EEEE, MMMM do, yyyy 'at' h:mm a"
      );

      /**
       * Remove current workflow tracking since we're scheduling a new one
       * The new workflow will create its own tracking entry
       */
      await WorkflowManagementService.removeKeywordMentionsWorkflowTracking(
        payload.platform,
        keyword.id
      );

      return {
        data: {
          workflowUrl,
          keywordId: keyword.id,
          platform: payload.platform,
          scheduleTime: readableScheduleTime,
          shouldScheduleNextTask: scheduleNextTaskData.shouldScheduleNextTask,
        },
        msg: 'Retriggered workflow',
      };
    });
  }

  return {
    type: 'success',
    data: {
      keywordId: keyword.id,
      platform: payload.platform,
      mentionsProcessed: true,
    },
    msg: 'Workflow completed successfully',
  };
};

export const processMentionsWorkflow = createWorkflow(processMentionsWorkflowHandler);
