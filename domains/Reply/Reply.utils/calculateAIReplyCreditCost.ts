import {
  CREDITS_PER_AI_REPLY_MIN,
  CREDITS_PER_AI_REPLY_MEDIUM,
  CREDITS_PER_AI_REPLY_MAX,
  CREDITS_PER_AI_REPLY_WEB_SEARCH,
  CREDITS_PER_AI_REPLY_DOC_SEARCH,
  type AIModelTier,
} from '@app/constants/credits';

type ChatTool = 'web_search' | 'sources';

/**
 * Get base credit cost for AI reply by model tier
 */
function getBaseCostByTier(modelTier: AIModelTier): number {
  switch (modelTier) {
    case 'min':
      return CREDITS_PER_AI_REPLY_MIN;
    case 'medium':
      return CREDITS_PER_AI_REPLY_MEDIUM;
    case 'max':
      return CREDITS_PER_AI_REPLY_MAX;
    default:
      return CREDITS_PER_AI_REPLY_MEDIUM;
  }
}

/**
 * Calculate the total credit cost for an AI reply based on model tier and enabled tools
 *
 * @param modelTier - The AI model tier (min, medium, max)
 * @param tools - Array of enabled tools (web_search, sources)
 * @returns Total credit cost
 */
export function calculateAIReplyCreditCost(modelTier: AIModelTier, tools: ChatTool[] = []): number {
  let cost = getBaseCostByTier(modelTier);

  if (tools.includes('web_search')) {
    cost += CREDITS_PER_AI_REPLY_WEB_SEARCH;
  }

  if (tools.includes('sources')) {
    cost += CREDITS_PER_AI_REPLY_DOC_SEARCH;
  }

  return cost;
}
