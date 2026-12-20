import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { Client } from '@upstash/workflow';
import { NextApiRequest, NextApiResponse } from 'next';

import { getAppUrl } from '@app/constants/app';
import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import {
  isAdvancedSubredditTriggerNode,
  isStandardSubredditTriggerNode,
} from '@app/domains/Automations/Automation.types/AutomationCanvasNode';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { AutomationService } from '@app/domains/Automations/Automation.service';
import { isFeatureEnabled, getFeatureDisabledResponse } from '@app/utils/features';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { WarmupScheduleService } from '@app/domains/WarmupSchedule/WarmupSchedule.services';
import { getAllPostReplyNodes } from '@app/domains/Automations/Automation.utils/getPostReplyNode';
import { RedditKarmaBuilderTriggerData } from '@app/domains/Automations/Automation.types/Workflow';
import { checkAutomationAccess } from '@app/domains/Automations/Automation.utils/checkAutomationAccess';
import { selectWeightedSubreddit } from '@app/domains/Automations/Automation.utils/selectWeightedSubreddit';
import { DEFAULT_REDDIT_KARMA_GOAL } from '@app/domains/Automations/Automation.constants/defaultRedditKarma';
import { isRedditKarmaBuilder } from '@app/domains/Automations/Automation.utils/templates/isRedditKarmaBuilder';

const log = new Logger({ name: 'automations/publish' });

const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

const post = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    const { id } = req.query;

    if (!id || Array.isArray(id)) {
      log.debug('Invalid automation ID', { id });
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Valid automation ID is required',
      });
    }

    log.info('Publishing automation', { automationId: id });

    const planVerificationResult = await AutomationService.verifyPlanForBusinessOnlyAutomation(
      id as AutomationId
    );

    switch (planVerificationResult.type) {
      case 'not_found':
        log.warn('Automation not found during plan verification', { automationId: id });

        return res.status(404).json({
          type: responseTypes.NOT_FOUND,
          message: 'Automation not found',
        });

      case 'plan_unauthorized':
        log.warn('Workspace plan unauthorized for this automation', {
          automationId: id,
          requiredPlan: planVerificationResult.requiredPlan,
          currentPlan: planVerificationResult.currentPlan,
        });

        return res.status(403).json({
          type: responseTypes.PLAN_UNAUTHORIZED,
          currentPlan: planVerificationResult.currentPlan,
          requiredPlan: planVerificationResult.requiredPlan,
          message: 'Your current plan does not support publishing this automation',
        });

      case 'authorized':
        break;

      default:
        return assertNever(planVerificationResult);
    }

    const previousAutomation = await AutomationService.getAutomationById(id as AutomationId);

    switch (previousAutomation.type) {
      case 'automation_not_found':
        log.warn('Automation not found', { automationId: id });

        return res.status(404).json({
          type: responseTypes.NOT_FOUND,
          message: 'Automation not found',
        });

      case 'success':
        break;

      default:
        return assertNever(previousAutomation);
    }

    const hasSubredditTrigger = previousAutomation.data.flow.nodes.some(
      (node) => node.type === 'trigger' && node.data.variant === 'new_subreddit_post'
    );

    /**
     * Subreddit triggers read Reddit with the app's own Reddit API keys (optional)
     */
    if (hasSubredditTrigger && !isFeatureEnabled('redditApi')) {
      return res.status(503).json(getFeatureDisabledResponse('redditApi'));
    }

    const previousAutomationState = previousAutomation.data.status;

    const result = await AutomationService.updateAutomationToLive(id as AutomationId);

    switch (result.type) {
      case 'success': {
        log.info('Automation published successfully', {
          automationId: id,
        });

        /**
         * Check if the automation has a new subreddit post trigger node
         */
        const newSubredditPostTriggerNode = result.data.flow.nodes.find(
          (node) => node.type === 'trigger' && node.data.variant === 'new_subreddit_post'
        );

        /**
         * Trigger the Reddit workflow on first publish or when resuming from PAUSED
         * Also create a warmup schedule for it (if it doesn't exist)
         */
        if (
          (previousAutomationState === 'DRAFT' || previousAutomationState === 'PAUSED') &&
          newSubredditPostTriggerNode
        ) {
          log.info('Detected Reddit automation - triggering workflow', {
            automationId: id,
          });

          let subreddit: string | null = null;

          if (isStandardSubredditTriggerNode(newSubredditPostTriggerNode)) {
            subreddit = newSubredditPostTriggerNode.data.subreddit;
          }

          if (isAdvancedSubredditTriggerNode(newSubredditPostTriggerNode)) {
            subreddit = selectWeightedSubreddit(newSubredditPostTriggerNode.data.subredditRatios);
          }

          if (!subreddit) {
            log.error('No subreddit found for Reddit automation', {
              automationId: id,
            });

            return res.status(400).json({
              type: responseTypes.BAD_REQUEST,
              message: 'Reddit automation requires a subreddit',
            });
          }

          /**
           * Fallback: Create warmup schedule for Reddit Karma Builder if absent.
           * Backwards compatibility for old automations.
           */
          if (isRedditKarmaBuilder(result.data)) {
            const postReplyNodes = getAllPostReplyNodes(result.data.flow.nodes);
            const platformUserId = postReplyNodes[0].data.connectedAccountId;

            if (!platformUserId) {
              log.error('No connected account found for Reddit Karma Builder automation', {
                automationId: id,
              });

              return res.status(400).json({
                type: responseTypes.BAD_REQUEST,
                message: 'Reddit Karma Builder automation requires a connected Reddit account',
              });
            }

            try {
              const existingWarmupSchedule = await WarmupScheduleService.getWarmupSchedule({
                platformUserId,
                platform: 'reddit',
                warmupType: 'reddit_karma_builder',
              });

              if (!existingWarmupSchedule) {
                await WarmupScheduleService.createRedditWarmupSchedule({
                  platformUserId,
                  startingKarma: 0, // Default starting karma for new warmup
                  warmupType: 'reddit_karma_builder',
                  karmaGoal: DEFAULT_REDDIT_KARMA_GOAL, // Default karma goal
                });

                log.info('Created Reddit Karma Builder warmup schedule', {
                  automationId: id,
                  platformUserId,
                });
              } else {
                log.info('Reddit Karma Builder warmup schedule already exists', {
                  automationId: id,
                  platformUserId,
                });
              }
            } catch (warmupError) {
              console.error(warmupError);
              log.error('Failed to create Reddit Karma Builder warmup schedule', {
                automationId: id,
                error: warmupError,
              });

              // Revert automation state
              try {
                await AutomationService.updateAutomation({
                  status: 'DRAFT',
                  projectId: result.data.projectId,
                  automationId: id as AutomationId,
                  workspaceId: result.data.workspaceId,
                });

                log.info('Reverted automation status to DRAFT due to warmup creation failure', {
                  automationId: id,
                });
              } catch (revertError) {
                console.error(revertError);
                log.error('Failed to revert automation status after warmup creation failure', {
                  automationId: id,
                  error: revertError,
                });
              }

              return res.status(500).json({
                type: responseTypes.INTERNAL_ERROR,
                message: 'Failed to create warmup schedule for Reddit Karma Builder automation',
              });
            }
          }

          try {
            const BASE_URL = getAppUrl();

            const workflowUrl = `${BASE_URL}/api/automations/${id}/reddit-karma-builder`;

            const payload: RedditKarmaBuilderTriggerData = {
              subreddit: subreddit.toLowerCase(),
            };

            await upstashWorkflowClient.trigger({
              url: workflowUrl,
              body: payload,
              retries: 3,
            });

            log.info('Reddit Karma Builder workflow triggered successfully', {
              automationId: id,
              subreddit,
            });
          } catch (error) {
            /**
             * TODO: critical error - we should perhaps move this to a queue (to be retried / DLQ)
             */
            console.error(error);
            log.error('Failed to trigger Reddit Karma Builder workflow', {
              automationId: id,
              error,
            });
          }
        }

        return res.status(200).json({
          data: result.data,
          type: responseTypes.SUCCESS,
          message: 'Automation published successfully',
        });
      }

      case 'automation_not_found':
        log.warn('Automation not found', { automationId: id });

        return res.status(404).json({
          type: responseTypes.NOT_FOUND,
          message: 'Automation not found',
        });

      case 'invalid_workflow':
        log.warn('Invalid workflow', { automationId: id, errors: result.errors });

        return res.status(400).json({
          type: responseTypes.INVALID_AUTOMATION_WORKFLOW,
          message: `Cannot publish invalid workflow: ${result.errors.map((e) => e.msg).join(', ')}`,
          errors: result.errors,
        });

      case 'workspace_automation_limit_reached':
        log.warn('Workspace automation limit reached', { automationId: id });

        return res.status(403).json({
          type: responseTypes.WORKSPACE_AUTOMATION_LIMIT_REACHED,
          message:
            'Workspace automation limit reached. Please upgrade your plan for more automations.',
        });

      default:
        return assertNever(result);
    }
  } catch (error) {
    log.error('Internal server error during automation publish', { error });

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info(`Handling ${req.method} request`, {
    url: req.url,
  });

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user || !user.id) {
    return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
  }

  const uid = user.id as UserId;

  if (req.method !== 'POST') {
    log.warn('Method not allowed', { method: req.method });

    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  try {
    const access = await checkAutomationAccess({ userId: uid, automationId: req.query.id });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }
  } catch (error) {
    log.error('Error checking automation access', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }

  return post(req, res);
}
