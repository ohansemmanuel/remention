import { Logger } from 'tslog';
import { ValidationError } from 'yup';
import { format, fromUnixTime } from 'date-fns';
import { Client, WorkflowContext } from '@upstash/workflow';
import { createWorkflow } from '@upstash/workflow/nextjs';

import { getAppUrl } from '@app/constants/app';
import { assertNever } from '@app/utils/assertNever';
import {
  KeywordMentionTriggerData,
  RedditKarmaBuilderTriggerData,
  redditKarmaBuilderTriggerSchema,
} from '@app/domains/Automations/Automation.types/Workflow';
import { SocialTokenService } from '@app/domains/Social/Social.service';
import { RedditService } from '@app/domains/Social/Social.service/Reddit';
import { WarmupScheduleService } from '@app/domains/WarmupSchedule/WarmupSchedule.services';
import { AutomationDailyPostLimitService } from '@app/domains/Social/Social.service/AutomationDailyPostLimitService';

import { RedditToken } from '@app/domains/Social/Social.types/SocialToken';
import {
  isAdvancedSubredditTriggerNode,
  isStandardSubredditTriggerNode,
} from '../Automation.types/AutomationCanvasNode';
import { AutomationService } from '../Automation.service';
import { AutomationId } from '../Automation.types/AutomationId';
import { getAllPostReplyNodes } from '../Automation.utils/getPostReplyNode';
import { selectWeightedSubreddit } from '../Automation.utils/selectWeightedSubreddit';
import {
  filterUnseenSubredditPosts,
  getSubredditPollIntervalMinutes,
} from '../Automation.utils/filterUnseenSubredditPosts';
import { DEFAULT_REDDIT_KARMA_GOAL } from '../Automation.constants/defaultRedditKarma';
import { WorkflowManagementService } from '../Automation.service/WorkflowManagementService';
import { isRedditKarmaBuilderTriggerNode } from '../Automation.utils/templates/isRedditKarmaBuilder';

import { mentionTriggerWorkflow } from './mentionTriggerWorkflow';
import { TEMPLATE_ALIAS } from '../Automation.constants/templateAlias';

const redditService = new RedditService();
const log = new Logger({ name: 'reddit-karma-builder-workflow' });
const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

/**
 *
 * This workflow is responsible for processing every subreddit triggered
 * automation whether they are a reddit karma builder (template) automation or not.
 */
const redditKarmaBuilderWorkflowHandler = async (context: WorkflowContext) => {
  /**
   * Step 1: Validate inputs
   */
  const initialStepResults = await context.run('Get initial step results', async () => {
    const { url } = context;
    const triggerData = context.requestPayload;
    const { workflowRunId } = context;
    const automationId = url?.split('/').slice(-2)[0];

    log.info('Starting workflow run', { automationId, workflowRunId, triggerData });

    if (!automationId) {
      log.error('No automation ID found in URL', { url });
      return;
    }

    let validatedTriggerData: RedditKarmaBuilderTriggerData;

    try {
      validatedTriggerData = redditKarmaBuilderTriggerSchema.validateSync(triggerData, {
        abortEarly: true,
        stripUnknown: true,
      });
    } catch (error) {
      if (error instanceof ValidationError) {
        log.error('Invalid trigger data', {
          errors: error.errors[0],
        });
      }
      return;
    }

    const automationResult = await AutomationService.getAutomationById(
      automationId as AutomationId
    );

    switch (automationResult.type) {
      case 'automation_not_found':
        /**
         * Possible since Reddit Karma Builder automations
         * can't be "paused" in the UI for now - they must
         * be deleted instead
         */
        log.warn('Automation not found', { automationId });
        return;

      case 'success': {
        if (automationResult.data.status === 'COMPLETED') {
          log.info('Automation is completed, skipping workflow run', {
            automationId,
            workflowRunId,
          });

          return;
        }

        break;
      }

      default: {
        assertNever(automationResult);
        break;
      }
    }

    const postReplyNodes = getAllPostReplyNodes(automationResult.data.flow.nodes);
    const isRKBTemplate =
      automationResult.data.metadata?.template ===
      TEMPLATE_ALIAS.REDDIT_KARMA_BUILDER_TEMPLATE_ALIAS;

    /**
     * RKB template automations require exactly 1 post reply node.
     * Standard automations may have 0 post reply nodes
     * (e.g., subreddit monitor → guardrail → Slack).
     * More than 1 post reply node is never allowed.
     */
    if (isRKBTemplate && (postReplyNodes.length === 0 || postReplyNodes.length > 1)) {
      log.info('Invalid number of post reply nodes found for RKB, skipping workflow run', {
        workflowRunId,
        postReplyNodesLength: postReplyNodes.length,
      });

      return;
    }

    if (!isRKBTemplate && postReplyNodes.length > 1) {
      log.info('Multiple post reply nodes found, skipping workflow run', {
        workflowRunId,
        postReplyNodesLength: postReplyNodes.length,
      });

      return;
    }

    let postReplyLimitReached = false;
    let connectedAccountId: string | null = null;

    if (postReplyNodes.length > 0) {
      /**
       * Check automation daily post limits first (highest priority check before warmup tokens)
       */
      const dailyLimitCheckResults =
        await AutomationDailyPostLimitService.checkAnyAutomationDailyPostLimitReached({
          postReplyNodes,
          automationId,
          isTestRun: false,
        });

      postReplyLimitReached = dailyLimitCheckResults.limitReached;

      if (postReplyLimitReached) {
        log.info('Automation daily post limit reached for one or more nodes', {
          workflowRunId,
        });
      }

      connectedAccountId = postReplyNodes[0].data.connectedAccountId ?? null;

      if (!connectedAccountId) {
        log.info('No connected account ID found, skipping workflow run', {
          workflowRunId,
        });
        return;
      }
    }

    /**
     *  In advanced mode we pick a subreddit randomly based on the configured weights.
     *  Doing the pick here (instead of at the queue/trigger time) avoids re-queuing complexity.
     */
    const triggerNode = automationResult.data.flow.nodes.find(isRedditKarmaBuilderTriggerNode);

    if (!triggerNode) {
      log.error('No trigger node found, skipping workflow run', {
        workflowRunId,
      });

      return;
    }

    /**
     * If automation has been updated, use the subreddit from the trigger node
     * Otherwise, use the subreddit from the trigger data (validated)
     */

    let selectedSubreddit = validatedTriggerData.subreddit;

    if (isStandardSubredditTriggerNode(triggerNode)) {
      selectedSubreddit = triggerNode.data.subreddit.toLowerCase();
    }

    if (isAdvancedSubredditTriggerNode(triggerNode)) {
      const weightedSelection = selectWeightedSubreddit(triggerNode.data.subredditRatios);

      if (weightedSelection) {
        selectedSubreddit = weightedSelection;
      }
    }

    await WorkflowManagementService.saveActiveWorkflow({
      workflowUrl: context.url,
      workflowRunId: workflowRunId,
      subreddit: selectedSubreddit,
      workflowType: 'reddit_karma_builder',
      projectId: automationResult.data.projectId,
      automationId: automationId as AutomationId,
      workspaceId: automationResult.data.workspaceId,
      triggerMode: triggerNode?.data.mode ?? 'standard',
    });

    return {
      validatedTriggerData: {
        ...validatedTriggerData,
        subreddit: selectedSubreddit,
      },
      automationId,
      workflowRunId,
      requestUrl: url,
      connectedAccountId,
      postReplyLimitReached,
      triggerNodeMode: triggerNode?.data.mode ?? 'standard',
      automationTemplate: automationResult.data.metadata?.template ?? 'standard',
    };
  });

  if (!initialStepResults) {
    log.error('Invalid initial step results', { initialStepResults });

    await context.cancel();
    return;
  }

  const { subreddit } = initialStepResults.validatedTriggerData;

  /**
   * Step 2: Get latest subreddit posts
   */
  const latestPosts = await context.run('Get latest subreddit posts', async () => {
    if (initialStepResults.postReplyLimitReached) {
      log.info('Daily post limit reached, skipping subreddit fetch');

      return [];
    }

    let sort: 'new' | 'rising' = 'new';

    if (initialStepResults.connectedAccountId) {
      const warmupType =
        initialStepResults.automationTemplate === 'reddit_karma_builder'
          ? 'reddit_karma_builder'
          : 'default';

      const warmupSchedule = await WarmupScheduleService.getWarmupSchedule({
        platform: 'reddit',
        platformUserId: initialStepResults.connectedAccountId,
        warmupType,
      });

      const warmupInProgress =
        (warmupSchedule?.targetWarmupDays ?? 0) > (warmupSchedule?.activeDays ?? 0);

      const activeDays = warmupSchedule?.activeDays ?? 0;

      /**
       * When warmup is in progress, we sort by rising posts every 5 days
       * Otherwise, we sort by new posts
       */
      sort = warmupInProgress ? (activeDays > 0 && activeDays % 5 === 0 ? 'rising' : 'new') : 'new';
    }

    const getRecentPosts = async () => {
      switch (sort) {
        case 'rising': {
          const posts = await redditService.getLatestSubredditPosts(
            subreddit,
            25,
            'rising',
            'hour'
          );

          /**
           * The Reddit API still returns posts that don't fit the time filter
           * Perform a manual filter here to remove posts beyond one hour ago
           */
          const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

          return posts
            .filter((post) => new Date(post.created) >= oneHourAgo)
            .sort((a, b) => a.numComments - b.numComments);
        }

        case 'new': {
          const posts = await redditService.getLatestSubredditPosts(subreddit, 5, 'new');

          /**
           * Prioritise truly recent posts
           */
          const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

          return posts
            .filter((post) => new Date(post.created) >= oneHourAgo)
            .sort((a, b) => a.numComments - b.numComments);
        }

        default: {
          return assertNever(sort);
        }
      }
    };

    /**
     * Each poll looks at the last hour but polls run more often, so skip posts an
     * earlier poll already handed to the per-post workflow
     */
    return filterUnseenSubredditPosts(
      initialStepResults.automationId as AutomationId,
      await getRecentPosts()
    );
  });

  /**
   * Step 3: Invoke the keyword trigger workflow
   */
  const keywordTriggerWorkflowBody: KeywordMentionTriggerData[] = latestPosts.map((post) => ({
    url: post.url,
    title: post.title,
    platform: 'reddit',
    media: post.media,
    author: post.author,
    // some Reddit posts do not have text, so we use the title - to not fail workflow validation
    text: post.text || post.title,
  }));

  for (const triggerData of keywordTriggerWorkflowBody) {
    /**
     * Use call and not invoke to avoid cancelling
     * the workflow if the keyword trigger workflow fails
     */
    await context.call('Invoking keyword trigger workflow', {
      workflow: mentionTriggerWorkflow,
      body: triggerData,
      /**
       * Limit the number of concurrent runs of the keyword trigger workflow
       * This helps reduce race conditions e.g., we can be sure that
       * checks like "lastPostTime" will be respected
       */
      flowControl: {
        parallelism: 1,
        key: initialStepResults.automationId,
      },
    });
  }

  /**
   * Step 4: Decide workflow rerun
   * Note that we make API calls again here e.g., for automation
   * This is to make sure we have the latest data e.g., during updates
   */
  const scheduleNextTaskData = await context.run('Decide workflow rerun', async () => {
    log.info('Deciding workflow rerun');

    const { automationId, workflowRunId } = initialStepResults;

    const automationResult = await AutomationService.getAutomationById(
      automationId as AutomationId
    );

    switch (automationResult.type) {
      case 'automation_not_found': {
        log.error('Automation not found', { automationId });

        // Clean up workflow tracking since automation doesn't exist
        await WorkflowManagementService.removeRedditMonitoringWorkflowTracking(
          automationId as AutomationId
        );

        return { type: 'automation_not_found', action: 'stopped' } as const;
      }

      case 'success': {
        break;
      }

      default:
        return assertNever(automationResult);
    }

    const cleanupWorkflowTracking = async () => {
      await WorkflowManagementService.removeRedditMonitoringWorkflowTracking(
        automationId as AutomationId
      );
    };

    const {
      flow: { nodes },
    } = automationResult.data;

    if (automationResult.data.status !== 'LIVE') {
      log.info('Automation is not live, skipping workflow run', {
        status: automationResult.data.status,
        workflowRunId,
      });

      await cleanupWorkflowTracking();

      return { type: 'automation_not_live', action: 'stopped' } as const;
    }

    const postReplyNodes = getAllPostReplyNodes(nodes);

    const automationType =
      automationResult.data.metadata?.template ===
      TEMPLATE_ALIAS.REDDIT_KARMA_BUILDER_TEMPLATE_ALIAS
        ? 'reddit_karma_builder'
        : 'standard';

    const getLatestSubreddit = (): string => {
      let latestSubreddit = subreddit.toLowerCase();

      const triggerNode = nodes.find(
        (node) => node.type === 'trigger' && node.data.variant === 'new_subreddit_post'
      );

      if (triggerNode) {
        if (isStandardSubredditTriggerNode(triggerNode)) {
          latestSubreddit = triggerNode.data.subreddit.toLowerCase();
        }

        if (isAdvancedSubredditTriggerNode(triggerNode)) {
          const weightedSelection = selectWeightedSubreddit(triggerNode.data.subredditRatios);

          if (weightedSelection) {
            latestSubreddit = weightedSelection;
          }
        }
      }

      return latestSubreddit;
    };

    const scheduleRetrigger = (delayMinutes: number, reason: string) => {
      const latestSubreddit = getLatestSubreddit();
      const scheduleTime = Math.floor(Date.now() / 1000) + delayMinutes * 60;

      log.info(`Scheduling workflow to run in ${delayMinutes} minutes (${reason})`, {
        automationId,
        subreddit: latestSubreddit,
        scheduleTime,
      });

      return {
        type: 'next_run_scheduled',
        action: 'continue',
        nextRunInterval: delayMinutes === 24 * 60 ? '24hrs' : `${delayMinutes}min`,
        reason,
        scheduleTime,
        subreddit: latestSubreddit,
      } as const;
    };

    /**
     * Reddit Karma Builder logic
     */
    const handleRedditKarmaBuilderLogic = async () => {
      if (postReplyNodes.length === 0 || postReplyNodes.length > 1) {
        log.info('Invalid number of post reply nodes found for RKB, skipping workflow run', {
          workflowRunId,
          postReplyNodesLength: postReplyNodes.length,
        });

        await cleanupWorkflowTracking();

        return { type: 'zero_or_multiple_post_reply_nodes_found', action: 'failed' } as const;
      }

      if (!postReplyNodes[0].data.connectedAccountId) {
        log.error('No connected account ID found for RKB, skipping workflow run', {
          workflowRunId,
        });

        await cleanupWorkflowTracking();

        return { type: 'no_connected_account_id_found', action: 'failed' } as const;
      }

      const { connectedAccountId } = postReplyNodes[0].data;

      const warmupSchedule = await WarmupScheduleService.getWarmupSchedule({
        platform: 'reddit',
        platformUserId: connectedAccountId,
        warmupType: 'reddit_karma_builder',
      });

      if (!warmupSchedule || warmupSchedule.warmupType !== 'reddit_karma_builder') {
        log.error('No warmup schedule found for RKB, skipping workflow run', {
          workflowRunId,
          warmupSchedule,
        });

        await cleanupWorkflowTracking();

        return { type: 'invalid_warmup_schedule', action: 'failed' } as const;
      }

      /**
       * Stop the workflow if we've reached the target warmup days
       */
      if (warmupSchedule.activeDays >= warmupSchedule.targetWarmupDays) {
        log.info('Target warmup days reached, exiting workflow', {
          workflowRunId,
          warmupSchedule,
        });

        await Promise.all([
          AutomationService.updateAutomation({
            status: 'COMPLETED',
            automationId: automationId as AutomationId,
            projectId: automationResult.data!.projectId,
            workspaceId: automationResult.data!.workspaceId,
          }),
          cleanupWorkflowTracking(),
        ]);

        return { type: 'target_warmup_days_reached', action: 'stopped' } as const;
      }

      /**
       * Check if the user has reached their karma goal every 7 days
       */
      if (warmupSchedule.activeDays % 7 === 0) {
        const karmaGoal = warmupSchedule.karmaGoal ?? DEFAULT_REDDIT_KARMA_GOAL;

        const token = (await SocialTokenService.getToken({
          platform: 'reddit',
          platformUserId: connectedAccountId,
          projectId: automationResult.data!.projectId,
          workspaceId: automationResult.data!.workspaceId,
        })) as RedditToken | null;

        if (!token) {
          log.error('No token found for user, skipping workflow run', {
            workflowRunId,
          });
          return { type: 'no_social_token_found', action: 'failed' } as const;
        }

        let failedToRefreshToken = false;
        let validAccessToken = token.accessToken;

        if (token.expiresAt && Date.now() >= token.expiresAt) {
          const refreshResult = await redditService.refreshUserAccessToken({
            refreshToken: token.refreshToken,
          });

          switch (refreshResult.type) {
            case 'success': {
              validAccessToken = refreshResult.data.accessToken;
              break;
            }

            case 'error': {
              console.error(refreshResult.error);
              log.error('Failed to refresh token, skipping workflow run', {
                workflowRunId,
                error: refreshResult.error,
              });
              failedToRefreshToken = true;
              break;
            }

            default: {
              assertNever(refreshResult);
              break;
            }
          }
        }

        if (validAccessToken && !failedToRefreshToken) {
          try {
            const userInfo = await redditService.getUserInfo({
              accessToken: validAccessToken,
            });

            log.info('User karma status', {
              karmaGoal,
              userId: userInfo.id,
              totalKarma: userInfo.totalKarma,
            });

            if (userInfo.totalKarma >= karmaGoal) {
              log.info('Karma goal reached, exiting workflow', {
                totalKarma: userInfo.totalKarma,
                karmaGoal,
                userId: userInfo.id,
              });

              await Promise.all([
                AutomationService.updateAutomation({
                  status: 'COMPLETED',
                  automationId: automationId as AutomationId,
                  projectId: automationResult.data.projectId,
                  workspaceId: automationResult.data.workspaceId,
                }),
                cleanupWorkflowTracking(),
              ]);

              return { type: 'karma_goal_reached', action: 'stopped' } as const;
            }
          } catch (error) {
            console.error(error);
            log.error('Failed to get user info, skipping workflow run', {
              workflowRunId,
              error,
            });
            // do not cancel the workflow e.g., if Reddit API is down, just continue
          }
        }
      }

      /**
       * Check if the user can still post and schedule the next run accordingly
       */
      const tokensRemaining = await WarmupScheduleService.checkRemainingTokens(
        'reddit',
        connectedAccountId,
        'reddit_karma_builder'
      );

      switch (tokensRemaining.status) {
        case 'tokens_not_set':
          return scheduleRetrigger(getSubredditPollIntervalMinutes(), 'tokens not set');

        case 'tokens_remaining':
          return scheduleRetrigger(getSubredditPollIntervalMinutes(), 'tokens remaining');

        case 'no_tokens_remaining':
          return scheduleRetrigger(24 * 60, 'no tokens remaining');

        default:
          assertNever(tokensRemaining);
      }
    };

    /**
     * Standard automation logic
     */
    const handleStandardAutomationLogic = async () => {
      /**
       * For standard automations, no post reply node is OK
       * e.g., automation could leverage webhooks to do
       * something entirely different
       */
      if (postReplyNodes.length === 0) {
        log.info('No post reply node found for standard automation, scheduling the next poll', {
          workflowRunId,
        });

        await cleanupWorkflowTracking();

        return scheduleRetrigger(getSubredditPollIntervalMinutes(), 'no post reply node');
      }

      /**
       * If there are multiple post reply nodes, that's not expected
       * This is something of a guardrail to also prevent spamming
       */
      if (postReplyNodes.length > 1) {
        log.info('Multiple post reply nodes found for standard automation, skipping workflow run', {
          workflowRunId,
          postReplyNodesLength: postReplyNodes.length,
        });

        await cleanupWorkflowTracking();

        return { type: 'multiple_post_reply_nodes_found', action: 'failed' } as const;
      }

      const { connectedAccountId } = postReplyNodes[0].data;

      if (!connectedAccountId) {
        log.error('No connected account ID found for standard automation, skipping workflow run', {
          workflowRunId,
        });

        await cleanupWorkflowTracking();

        return { type: 'no_connected_account_id_found', action: 'failed' } as const;
      }

      const tokensRemaining = await WarmupScheduleService.checkRemainingTokens(
        'reddit',
        connectedAccountId,
        'default'
      );

      switch (tokensRemaining.status) {
        case 'tokens_not_set':
          return scheduleRetrigger(getSubredditPollIntervalMinutes(), 'tokens not set');

        case 'tokens_remaining':
          return scheduleRetrigger(getSubredditPollIntervalMinutes(), 'tokens remaining');

        case 'no_tokens_remaining':
          return scheduleRetrigger(24 * 60, 'no tokens remaining');

        default:
          assertNever(tokensRemaining);
      }
    };

    /**
     * Check automation daily post limit first (highest priority)
     */
    const postReplyNodesForLimit = postReplyNodes.map((node) => ({
      id: node.id,
      data: {
        platform: node.data.platform,
        connectedAccountId: node.data.connectedAccountId,
        dailyPostLimit: node.data.dailyPostLimit,
      },
    }));

    const dailyLimitCheckResults =
      await AutomationDailyPostLimitService.checkAnyAutomationDailyPostLimitReached({
        postReplyNodes: postReplyNodesForLimit,
        automationId,
        isTestRun: false,
      });

    if (dailyLimitCheckResults.limitReached) {
      log.info('Daily post limit reachedscheduling next run in 24 hours', {
        automationId,
        workflowRunId,
      });

      return scheduleRetrigger(24 * 60, 'daily post limit reached');
    }

    /**
     * Handle different automation types
     */
    switch (automationType) {
      case 'reddit_karma_builder': {
        return handleRedditKarmaBuilderLogic();
      }

      case 'standard': {
        return handleStandardAutomationLogic();
      }

      default: {
        return assertNever(automationType);
      }
    }
  });

  /**
   * Step 5: Schedule next task if needed
   */
  if (scheduleNextTaskData && scheduleNextTaskData.type === 'next_run_scheduled') {
    await context.sleepUntil('wait-for-next-run', fromUnixTime(scheduleNextTaskData.scheduleTime));

    await context.run('Retrigger workflow', async () => {
      const API_ENDPOINT = getAppUrl();

      const workflowUrl = `${API_ENDPOINT}/api/automations/${initialStepResults.automationId}/reddit-karma-builder`;

      await upstashWorkflowClient.trigger({
        url: workflowUrl,
        body: {
          ...initialStepResults.validatedTriggerData,
          subreddit: scheduleNextTaskData.subreddit,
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
      await WorkflowManagementService.removeRedditMonitoringWorkflowTracking(
        initialStepResults.automationId as AutomationId
      );

      return {
        data: {
          workflowUrl,
          automationId: initialStepResults.automationId,
          subreddit: scheduleNextTaskData.subreddit,
          scheduleTime: readableScheduleTime,
          reason: scheduleNextTaskData.reason,
        },
        msg: 'Retriggered workflow',
      };
    });
  }
};

export const redditKarmaBuilderWorkflow = createWorkflow(redditKarmaBuilderWorkflowHandler);
