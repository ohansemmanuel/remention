import {
  CREDITS_PER_AUTOMATION_GENERATE_TEXT_MIN,
  CREDITS_PER_AUTOMATION_GENERATE_TEXT_MEDIUM,
  CREDITS_PER_AUTOMATION_GENERATE_TEXT_MAX,
  CREDITS_PER_AUTOMATION_WEB_SEARCH,
  CREDITS_PER_AUTOMATION_DOC_SEARCH,
  CREDITS_PER_AUTOMATION_MEMORY,
  CREDITS_PER_AUTOMATION_GUARDRAIL,
  CREDITS_PER_AUTOMATION_HUMANISER,
  getPostReplyCost,
} from '@app/constants/credits';
import { GenerateOrModifyTextNode, PostReplyNode } from '../Automation.types/AutomationCanvasNode';

const MODEL_CREDIT_COST = {
  min: CREDITS_PER_AUTOMATION_GENERATE_TEXT_MIN,
  medium: CREDITS_PER_AUTOMATION_GENERATE_TEXT_MEDIUM,
  max: CREDITS_PER_AUTOMATION_GENERATE_TEXT_MAX,
} as const;

export function calculateGenerateOrModifyTextCost(node: GenerateOrModifyTextNode): number {
  const model = node.data.model ?? 'medium';
  let cost = MODEL_CREDIT_COST[model];

  const { webSearchEnabled, selectedSourceIds, memory } = node.data;

  if (webSearchEnabled) {
    cost += CREDITS_PER_AUTOMATION_WEB_SEARCH;
  }

  if (selectedSourceIds && selectedSourceIds.length > 0) {
    cost += CREDITS_PER_AUTOMATION_DOC_SEARCH;
  }

  if (memory) {
    cost += CREDITS_PER_AUTOMATION_MEMORY;
  }

  return cost;
}

/**
 * Calculate credit cost for guardrail node
 */
export function calculateGuardrailCost(): number {
  return CREDITS_PER_AUTOMATION_GUARDRAIL;
}

/**
 * Calculate credit cost for humaniser node
 */
export function calculateHumaniserCost(): number {
  return CREDITS_PER_AUTOMATION_HUMANISER;
}

/**
 * Calculate credit cost for post_reply node based on platform
 * Platform is SupportedDirectPostingSocialIntegration: 'reddit' | 'x' | 'bsky'
 */
export function calculatePostReplyCost(node: PostReplyNode): number {
  const { platform } = node.data;

  return getPostReplyCost(platform);
}
