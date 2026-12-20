import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { withCreditCheck } from '@app/domains/Credits/Credits.utils/withCreditCheck';
import { CREDIT_OPERATION_TYPES } from '@app/domains/Credits/Credits.types/CreditTypes';
import { Logger } from 'tslog';
import {
  AutomationCanvasNode,
  GenerateOrModifyTextNode,
  PostReplyNode,
} from '../Automation.types/AutomationCanvasNode';
import {
  calculateGenerateOrModifyTextCost,
  calculateGuardrailCost,
  calculateHumaniserCost,
  calculatePostReplyCost,
} from './calculateAutomationNodeCreditCost';

const log = new Logger({ name: 'processNodeWithCredits' });

/**
 * Calculate credit cost for any automation node
 */
export function calculateNodeCreditCost(node: AutomationCanvasNode): number {
  switch (node.data.variant) {
    case 'generate_or_modify_text':
      return calculateGenerateOrModifyTextCost(node as GenerateOrModifyTextNode);
    case 'guardrail':
      return calculateGuardrailCost();
    case 'humaniser':
      return calculateHumaniserCost();
    case 'post_reply':
      return calculatePostReplyCost(node as PostReplyNode);
    // These nodes don't consume credits
    case 'keyword_mentions':
    case 'new_subreddit_post':
    case 'get_notified':
    case 'webhook':
      return 0;
    default:
      return 0;
  }
}

/**
 * Check if node requires credit charging
 */
export function nodeRequiresCredits(node: AutomationCanvasNode): boolean {
  const cost = calculateNodeCreditCost(node);
  return cost > 0;
}

/**
 * Wrap node execution with automatic credit charging
 *
 * Usage:
 * ```
 * const result = await processNodeWithCredits({
 *   node,
 *   workspaceId,
 *   automationId,
 *   nodeProcessor: async () => {
 *     return await nodeProcessorService.processAction(node, inputs, data);
 *   }
 * });
 * ```
 */
export async function processNodeWithCredits<T>(params: {
  node: AutomationCanvasNode;
  workspaceId: WorkspaceId;
  automationId: string;
  nodeProcessor: () => Promise<T>;
}): Promise<T> {
  const { node, workspaceId, automationId, nodeProcessor } = params;

  const creditsNeeded = calculateNodeCreditCost(node);

  // If node doesn't require credits, execute directly
  if (creditsNeeded === 0) {
    log.info('Node does not require credits, executing directly', {
      nodeId: node.id,
      nodeType: node.data.variant,
    });
    return nodeProcessor();
  }

  // Determine operation type based on node variant
  const operationType =
    node.data.variant === 'guardrail'
      ? CREDIT_OPERATION_TYPES.AUTOMATION_GUARDRAIL
      : node.data.variant === 'humaniser'
      ? CREDIT_OPERATION_TYPES.AUTOMATION_HUMANISER
      : node.data.variant === 'post_reply'
      ? CREDIT_OPERATION_TYPES.AUTOMATION_POST_REPLY
      : CREDIT_OPERATION_TYPES.AUTOMATION_GENERATE_TEXT;

  log.info('Processing node with credit check', {
    nodeId: node.id,
    nodeType: node.data.variant,
    creditsNeeded,
    workspaceId,
  });

  try {
    // Execute with credit check
    const result = await withCreditCheck({
      workspaceId,
      creditsNeeded,
      operationType,
      context: {
        automationId,
        nodeId: node.id,
      },
      operation: nodeProcessor,
    });

    log.info('Node processed successfully with credits charged', {
      nodeId: node.id,
      creditsUsed: creditsNeeded,
    });

    return result;
  } catch (error) {
    log.error('Node processing failed', {
      nodeId: node.id,
      error,
    });
    throw error;
  }
}
