import pAll from 'p-all';
import { Logger } from 'tslog';
import { ValidationError } from 'yup';
import { WorkflowContext } from '@upstash/workflow';
import { createWorkflow } from '@upstash/workflow/nextjs';

import { redis } from '@app/utils/redis';
import { assertNever } from '@app/utils/assertNever';
import { redisKeys } from '@app/constants/redisKeys';

import {
  KeywordMentionTriggerData,
  keywordMentionTriggerSchema,
} from '@app/domains/Automations/Automation.types/Workflow';
import { AutomationService } from '@app/domains/Automations/Automation.service';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { WarmupScheduleService } from '@app/domains/WarmupSchedule/WarmupSchedule.services';
import { getUpstreamNodes } from '@app/domains/Automations/Automation.utils/getUpstreamNodes';
import { getAllPostReplyNodes } from '@app/domains/Automations/Automation.utils/getPostReplyNode';
import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';
import { ProcessedNodeOutputs } from '@app/domains/Automations/Automation.types/ProcessedNodeOutputs';
import { NodeProcessorService } from '@app/domains/Automations/Automation.service/NodeProcessorService';
import { processNodeWithCredits } from '@app/domains/Automations/Automation.utils/processNodeWithCredits';
import { getWorkflowProcessingPlan } from '@app/domains/Automations/Automation.utils/getWorkflowProcessingPlan';
import { AutomationDailyPostLimitService } from '@app/domains/Social/Social.service/AutomationDailyPostLimitService';
import { isRedditKarmaBuilder } from '@app/domains/Automations/Automation.utils/templates/isRedditKarmaBuilder';

/**
 * Node status/output keys expire on their own, so runs that fail or are
 * cancelled don't leave them in Redis forever. Long enough to keep the
 * "already succeeded" guard (no double posting) through step retries and
 * manual re-runs of failed workflows.
 */
const NODE_STATE_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * Deletes a run's node status/output keys directly (no SCAN)
 */
const deleteNodeStateKeys = async (workflowRunId: string, nodeIds: string[]) => {
  const keys = nodeIds.flatMap((nodeId) => [
    redisKeys.workflow.nodeStatus(workflowRunId, nodeId),
    redisKeys.workflow.nodeOutput(workflowRunId, nodeId),
  ]);

  return keys.length > 0 ? redis.del(...keys) : 0;
};

const nodeProcessorService = new NodeProcessorService();
const log = new Logger({ name: 'mention-trigger-workflow' });

type NodeProcessingResult =
  | {
      nodeId: string;
      status: string;
      reason: string;
    }
  | undefined;

const mentionTriggerWorkflowHandler = async (context: WorkflowContext) => {
  /**
   * Step 1: Get Processing Plan
   */
  const initialStepResults = await context.run('Get Processing Plan', async () => {
    const { url } = context;
    const triggerData = context.requestPayload;
    const { workflowRunId } = context;
    const automationId = url?.split('/').slice(-2)[0];

    log.info('Starting workflow run', { automationId, workflowRunId });

    if (!automationId) {
      log.error('No automation ID found in URL', { url });
      return;
    }

    let validatedTriggerData: KeywordMentionTriggerData;

    try {
      validatedTriggerData = keywordMentionTriggerSchema.validateSync(triggerData, {
        abortEarly: true,
        stripUnknown: true,
      });
    } catch (error) {
      if (error instanceof ValidationError) {
        console.error('Invalid trigger data', {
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
        log.error('Automation not found', { automationId });
        return;

      case 'success':
        const {
          flow: { nodes, edges },
        } = automationResult.data;

        const automationStatus = automationResult.data.status;

        if (automationStatus !== 'LIVE') {
          log.info('Automation is not live, skipping workflow run', {
            status: automationStatus,
            workflowRunId,
          });

          return;
        }

        let postReplyLimitReached = false;
        let noPostReplyTokensRemaining = false;
        let connectedUpstreamNodes: AutomationCanvasNode[] = [];

        const postReplyNodes = getAllPostReplyNodes(nodes);
        const isRedditKarmaBuilderWorkflow = isRedditKarmaBuilder(automationResult.data);

        if (postReplyNodes.length > 0) {
          /**
           * Check automation daily post limits first (highest priority)
           */
          const dailyLimitCheckResults =
            await AutomationDailyPostLimitService.checkAnyAutomationDailyPostLimitReached({
              postReplyNodes,
              automationId,
              isTestRun: false,
            });

          postReplyLimitReached = dailyLimitCheckResults.limitReached;

          if (postReplyLimitReached) {
            log.info(
              'Automation daily post limit reached for one or more nodes, skipping upstream actions',
              {
                workflowRunId,
              }
            );

            /**
             * Get all upstream nodes for all post reply nodes with daily limits reached
             * Use cached results instead of making duplicate Redis calls
             */
            for (const postReplyNode of postReplyNodes) {
              const cachedResult = dailyLimitCheckResults.results[postReplyNode.id];

              if (cachedResult && cachedResult.limitReached) {
                const upstreamNodes = getUpstreamNodes({
                  nodes,
                  edges,
                  startNodeId: postReplyNode.id,
                });

                connectedUpstreamNodes = [
                  ...connectedUpstreamNodes,
                  ...upstreamNodes,
                  /**
                   * Include the post reply node, so its execution can also be skipped easily
                   * Otherwise, its processing fails as the required inputs will be unavailable
                   */
                  postReplyNode,
                ];
              }
            }
          } else {
            /**
             * Check warmup tokens only if daily limits are not reached
             */
            for (const postReplyNode of postReplyNodes) {
              if (postReplyNode.data.platform && postReplyNode.data.connectedAccountId) {
                const tokensRemaining = await WarmupScheduleService.checkRemainingTokens(
                  postReplyNode.data.platform,
                  postReplyNode.data.connectedAccountId,
                  isRedditKarmaBuilderWorkflow ? 'reddit_karma_builder' : 'default'
                );

                switch (tokensRemaining.status) {
                  case 'tokens_not_set':
                  case 'tokens_remaining':
                    break;

                  case 'no_tokens_remaining':
                    /**
                     * We can early exit all connected upstream nodes
                     */
                    noPostReplyTokensRemaining = true;

                    const upstreamNodes = getUpstreamNodes({
                      nodes,
                      edges,
                      startNodeId: postReplyNode.id,
                    });

                    connectedUpstreamNodes = [
                      ...connectedUpstreamNodes,
                      ...upstreamNodes,
                      /**
                       * Include the post reply node, so its execution can also be skipped easily
                       * Otherwise, its processing fails as the required inputs will be unavailable
                       */
                      postReplyNode,
                    ];
                    break;
                }
              }
            }
          }
        }

        const processingPlan = getWorkflowProcessingPlan({ nodes, edges });

        log.info('Processing plan generated.', { workflowRunId, processingPlan });

        return {
          nodes,
          workflowRunId,
          plan: processingPlan,
          postReplyLimitReached,
          connectedUpstreamNodes,
          noPostReplyTokensRemaining,
          isRedditKarmaBuilderWorkflow,
          automation: automationResult.data,
          triggerData: validatedTriggerData,
        };

      default:
        assertNever(automationResult);
    }
  });

  if (!initialStepResults) {
    log.error('Invalid initial step results', { initialStepResults });

    await context.cancel();
    return;
  }

  const {
    plan,
    workflowRunId,
    postReplyLimitReached,
    nodes: nodeDefinitions,
    connectedUpstreamNodes,
    noPostReplyTokensRemaining,
    isRedditKarmaBuilderWorkflow,
  } = initialStepResults;

  const nodeMap = new Map(nodeDefinitions.map((n) => [n.id, n]));
  const allNodeIds = plan.processingOrder.flat();
  const connectedUpstreamNodeMap = new Map((connectedUpstreamNodes || []).map((n) => [n.id, n]));

  /**
   * Step 2+: Process Levels Sequentially
   */
  for (let levelIndex = 0; levelIndex < plan.processingOrder.length; levelIndex++) {
    /**
     * Process all nodes within this level
     * Individual node status is checked/stored in Redis to handle non-idempotency across retries e.g., think of a node that posts to Twitter. Retrying the level should NOT post to Twitter again.
     */
    await context.run(`Process Level ${levelIndex}`, async () => {
      const levelNodeIds = plan.processingOrder[levelIndex] || []; // Get nodes for the current level index

      log.info(`Starting processing attempt for level ${levelIndex}`, {
        nodeCount: levelNodeIds.length,
        workflowRunId,
      });

      if (levelNodeIds.length === 0) {
        log.error('No nodes to process for level', { levelIndex, workflowRunId });

        await context.cancel();
        return;
      }

      const nodeProcessors = levelNodeIds.map<() => Promise<NodeProcessingResult>>(
        (nodeId) => async () => {
          const node = nodeMap.get(nodeId);

          if (!node) {
            log.error('Node definition not found for ID', { nodeId, workflowRunId });

            await context.cancel();
            return;
          }

          /**
           * Skip processing action nodes if noPostReplyTokensRemaining or postReplyLimitReached and this node is in connectedUpstreamNodes
           * This saves us needless action node processing e.g., AI model calls
           */
          if (
            node.type === 'action' &&
            (noPostReplyTokensRemaining || postReplyLimitReached) &&
            connectedUpstreamNodeMap.has(nodeId)
          ) {
            const reason = postReplyLimitReached
              ? 'no post reply limit remaining'
              : 'no post reply warmup tokens remaining';

            log.warn(`Skipping upstream node ${nodeId} due to ${reason}`, {
              workflowRunId,
            });

            return { nodeId, status: 'fulfilled', reason };
          }

          const nodeDetails = plan.nodeDetails[nodeId];

          if (!nodeDetails) {
            log.error('Plan details not found for node', { nodeId, workflowRunId });

            await context.cancel();
            return;
          }

          const statusKey = redisKeys.workflow.nodeStatus(workflowRunId, nodeId);
          const outputKey = redisKeys.workflow.nodeOutput(workflowRunId, nodeId);

          /**
           *  Check if the node was processed successfully in a previous attempt of this step
           */
          const existingStatus = await redis.get<string>(statusKey);

          if (existingStatus === 'success') {
            log.info(`Node ${nodeId} already succeeded in a previous attempt, skipping.`, {
              workflowRunId,
            });

            return { nodeId, status: 'fulfilled', reason: 'already_completed' };
          }

          /**
           *  Get inputs for processing the node (from nodes in previous levels)
           */
          const inputs: ProcessedNodeOutputs[] = [];
          const inputNodeIds = nodeDetails.inputsFrom || [];

          if (inputNodeIds.length > 0) {
            const inputResultKeys = inputNodeIds.map((inputId: string) =>
              redisKeys.workflow.nodeOutput(workflowRunId, inputId)
            );

            const inputResults = await redis.mget<Array<ProcessedNodeOutputs | null>>(
              ...inputResultKeys
            );

            for (let i = 0; i < inputNodeIds.length; i++) {
              const inputId = inputNodeIds[i];
              const outputJson = inputResults[i];

              if (!outputJson) {
                log.error(
                  `Consistency Error: Missing required input from node ${inputId} for node ${nodeId}.`
                );

                return { nodeId, status: 'rejected', reason: 'missing_input' };
              }

              inputs[i] = outputJson;
            }
          } else {
            /**
             * Handle starting nodes i.e., trigger nodes
             */
            switch (node.type) {
              case 'trigger':
                switch (node.data.variant) {
                  case 'new_subreddit_post':
                  case 'keyword_mentions':
                    inputs.push({
                      type: 'trigger',
                      output: initialStepResults.triggerData,
                    });
                    break;

                  default:
                    assertNever(node.data);
                }
                break;

              case 'action':
                break;

              default:
                assertNever(node);
            }
          }

          /**
           *  Execute Node Logic with Credit Charging
           */
          try {
            const result = await processNodeWithCredits({
              node,
              workspaceId: initialStepResults.automation.workspaceId,
              automationId: initialStepResults.automation.id,
              nodeProcessor: async () =>
                nodeProcessorService.processAction(node, inputs, {
                  triggerData: initialStepResults.triggerData,
                  projectId: initialStepResults.automation.projectId,
                  workspaceId: initialStepResults.automation.workspaceId,
                  automationId: initialStepResults.automation.id,
                  isRedditKarmaBuilderWorkflow,
                }),
            });

            if (result.type === 'guardrail' && !result.output) {
              return { nodeId, status: 'rejected', reason: 'guardrail_failed' };
            }

            await redis.set(statusKey, 'success', { ex: NODE_STATE_TTL_SECONDS });
            await redis.set(outputKey, result, { ex: NODE_STATE_TTL_SECONDS });

            log.info(`Node ${nodeId} successfully processed and state updated.`, { workflowRunId });
            return { nodeId, status: 'fulfilled', reason: 'successfully processed' };
          } catch (error) {
            log.error(`Node ${nodeId} processing failed during execution.`, {
              error,
              workflowRunId,
            });

            await redis.set(statusKey, 'error', { ex: NODE_STATE_TTL_SECONDS });
            throw error;
          }
        }
      );

      try {
        const results = await pAll(nodeProcessors, { concurrency: 5, stopOnError: false });

        const guardrailFailures = results.filter(
          (r) => r?.status === 'rejected' && r?.reason === 'guardrail_failed'
        );

        const invalidInputFailures = results.filter(
          (r) => r?.status === 'rejected' && r?.reason === 'missing_input'
        );

        if (invalidInputFailures.length > 0) {
          log.error('Invalid input failures', {
            workflowRunId,
            invalidInputFailures,
          });

          await deleteNodeStateKeys(workflowRunId, allNodeIds);
          await context.cancel();
        }

        if (guardrailFailures.length > 0) {
          log.error('Guardrail node failed, cancelling workflow.', { workflowRunId });

          await deleteNodeStateKeys(workflowRunId, allNodeIds);
          await context.cancel();
        }

        log.info(`Level ${levelIndex} completed successfully. Processed ${results.length} nodes.`, {
          workflowRunId,
        });

        return {
          results,
          level: levelIndex,
          status: 'success',
          processedCount: results.length,
        };
      } catch (error) {
        if (error instanceof AggregateError) {
          const { errors } = error;
          const failedCount = errors.length;

          const errorMsg = `Level ${levelIndex} processing attempt failed. ${failedCount} node(s) failed processing.`;

          log.error(errorMsg, {
            workflowRunId,
            errors,
          });
        }

        throw error;
      }
    });
  }

  await context.run('Final Cleanup', async () => {
    const deletedCount = await deleteNodeStateKeys(workflowRunId, allNodeIds);

    log.info(`Cleaned up ${deletedCount} Redis keys for the workflow run.`, { workflowRunId });
  });
};

export const mentionTriggerWorkflow = createWorkflow(mentionTriggerWorkflowHandler);
