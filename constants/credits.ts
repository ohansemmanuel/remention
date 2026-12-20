import type { SupportedDirectPostingSocialIntegration } from '@app/domains/Social/Social.types/SocialProvider';

// ============================================================================
// CREDIT ERROR MESSAGES
// ============================================================================

/**
 * Error message returned when user lacks credits to generate AI reply
 */
export const INSUFFICIENT_CREDITS_FOR_AI_REPLY_ERROR = 'Insufficient credits to generate reply';

// ============================================================================
// PRICING MODEL
// ============================================================================

/**
 * Base credit value in USD (includes cost multiplier + gross margin)
 * 1 credit = $0.007
 */
export const CREDIT_VALUE_USD = 0.007;

// ============================================================================
// CREDIT COSTS PER OPERATION
// ============================================================================

/**
 * Cost for AI enrichment of a single mention
 */
export const CREDITS_PER_MENTION_ENRICHMENT = 0.1;

/**
 * Cost for fetching a single mention
 * + Bright data enrichment
 *
 * Combined with enrichment: 1 mention = 1 credit
 */
export const CREDITS_PER_MENTION_FETCH = 0.9;

// ============================================================================
// AI REPLY CREDITS (by model tier)
// ============================================================================

/**
 * AI Reply - Min tier (Gemini 2.5 Flash Lite)
 * Cost: ~$0.000064/reply → 99.1% margin at 1 credit
 */
export const CREDITS_PER_AI_REPLY_MIN = 1;

/**
 * AI Reply - Medium tier (Gemini 2.5 Flash)
 * Cost: ~$0.00024/reply → 98.3% margin at 2 credits
 */
export const CREDITS_PER_AI_REPLY_MEDIUM = 2;

/**
 * AI Reply - Max tier (Gemini 2.5 Pro)
 * Cost: ~$0.004/reply → 88.6% margin at 5 credits
 */
export const CREDITS_PER_AI_REPLY_MAX = 5;

/**
 * Additional cost when web search tool is enabled
 * Exa costs ~$0.005/call, 2 credits ($0.014) provides ~64% margin
 */
export const CREDITS_PER_AI_REPLY_WEB_SEARCH = 2;

/**
 * Additional cost when document search tool is enabled
 */
export const CREDITS_PER_AI_REPLY_DOC_SEARCH = 1;

/**
 * Additional cost when memory tool is enabled
 */
export const CREDITS_PER_AI_REPLY_MEMORY = 1;

// ============================================================================
// AUTOMATION CREDITS
// ============================================================================

/**
 * Automation generate text - Min tier (uses Flash Lite)
 * Same cost as AI reply min tier
 */
export const CREDITS_PER_AUTOMATION_GENERATE_TEXT_MIN = 1;

/**
 * Automation generate text - Medium tier (uses Flash)
 * Same cost as AI reply medium tier
 */
export const CREDITS_PER_AUTOMATION_GENERATE_TEXT_MEDIUM = 2;

/**
 * Automation generate text - Max tier (uses Pro)
 * Same cost as AI reply max tier
 */
export const CREDITS_PER_AUTOMATION_GENERATE_TEXT_MAX = 5;

/**
 * Additional cost when web search is enabled in automation
 * Exa costs ~$0.005/call, 2 credits ($0.014) provides ~64% margin
 */
export const CREDITS_PER_AUTOMATION_WEB_SEARCH = 2;

/**
 * Additional cost when document search is enabled in automation
 */
export const CREDITS_PER_AUTOMATION_DOC_SEARCH = 1;

/**
 * Additional cost when memory tool is enabled in automation
 */
export const CREDITS_PER_AUTOMATION_MEMORY = 1;

/**
 * Cost for automation guardrail node
 */
export const CREDITS_PER_AUTOMATION_GUARDRAIL = 1;

/**
 * Cost for automation humaniser node
 */
export const CREDITS_PER_AUTOMATION_HUMANISER = 2;

/**
 * Cost for automation post_reply node by platform
 *
 * Twitter (x): $200/month API cost (amortized across usage)
 * Reddit: Free API
 * Bluesky: Free API
 *
 * NOTE: This must include ALL platforms from SupportedDirectPostingSocialIntegration.
 * TypeScript will error if a platform is missing.
 */
export const CREDITS_PER_AUTOMATION_POST_REPLY: Record<
  SupportedDirectPostingSocialIntegration,
  number
> = {
  x: 5, // Twitter - covers $200/mo API cost
  reddit: 0, // Free
  bsky: 0, // Free API
};

/**
 * Get post reply cost for a specific platform
 */
export function getPostReplyCost(platform: SupportedDirectPostingSocialIntegration | null): number {
  if (!platform) {
    return 0;
  }

  return CREDITS_PER_AUTOMATION_POST_REPLY[platform];
}

// ============================================================================
// PLAN CREDIT ALLOCATIONS (Monthly)
// ============================================================================

/**
 * Monthly credit allocations for regular paid plans
 *
 * Allocation Strategy:
 * - Based on keyword capacity per plan (see constants/limits.ts)
 * - Aligned with LTD tier allocations for consistency
 * - Covers ~80% keyword utilization comfortably
 *
 * Keyword limits → Credit math:
 * - Starter: 5 keywords × ~1,500 credits/keyword = ~7,500 → rounded to 10,000
 * - Pro: 30 keywords × ~1,500 credits/keyword = ~45,000 → aligned to 30,000 (tier-4 LTD)
 * - Max: 120 keywords × ~1,500 credits/keyword = ~180,000 → capped to 100,000 (2× tier-5 LTD)
 *
 * At 1 credit = 1 mention, 2 credits = 1 AI reply (medium):
 * - Starter: 10,000 mentions OR 5,000 AI replies OR mix
 * - Pro: 30,000 mentions OR 15,000 AI replies OR mix
 * - Max: 100,000 mentions OR 50,000 AI replies OR mix
 * - Business: 300,000 mentions OR 150,000 AI replies OR mix
 */
export const PLAN_CREDIT_ALLOCATIONS = {
  starter: 10000,
  pro: 30000,
  max: 100000,
  business: 300000,
} as const;

/**
 * Credit allocation for free trial / no-CC trial users
 * ~1,000 mentions OR ~500 AI replies (medium)
 */
export const FREE_TRIAL_CREDITS = 1000;

/**
 * LTD plan credit allocations (keeping existing values)
 */
export const LTD_CREDIT_ALLOCATIONS = {
  'tier-1': 5000,
  'tier-2': 10000,
  'tier-3': 20000,
  'tier-4': 30000,
  'tier-5': 50000,
} as const;

// ============================================================================
// CREDIT PURCHASE BUNDLES
// ============================================================================

/**
 * Credit bundles for one-time purchases
 *
 * PRICING PHILOSOPHY (Cursor-style):
 * - Make top-ups feel trivial and habitual
 * - Low absolute prices that don't require "thinking"
 * - Still profitable: actual cost ~$0.0009/credit
 *
 * All bundles roll over and never expire
 *
 * NOTE: Update variant_id values after creating products in LemonSqueezy
 */
export const CREDIT_BUNDLES = [
  {
    id: 'boost',
    name: 'Boost',
    credits: 1000,
    priceUsd: 4.99,
    pricePerCredit: 0.00499,
    savings: 0,
    description: 'Quick top-up • ~1,000 mentions',
    variant_id: '1197061',
  },
  {
    id: 'standard',
    name: 'Standard',
    credits: 5000,
    priceUsd: 14.99,
    pricePerCredit: 0.002998,
    savings: 40,
    popular: true,
    description: 'Best value • ~5,000 mentions',
    variant_id: '1197067',
  },
  {
    id: 'plus',
    name: 'Plus',
    credits: 12000,
    priceUsd: 29.99,
    pricePerCredit: 0.002499,
    savings: 50,
    description: 'Power users • ~12,000 mentions',
    variant_id: '1197062',
  },
  {
    id: 'pro',
    name: 'Pro',
    credits: 25000,
    priceUsd: 49.99,
    pricePerCredit: 0.002,
    savings: 60,
    description: 'Maximum value • ~25,000 mentions',
    variant_id: '1197066',
  },
] as const;

export type CreditBundleId = (typeof CREDIT_BUNDLES)[number]['id'];

// ============================================================================
// CREDIT USAGE ORDER
// ============================================================================

/**
 * Order in which different credit types are consumed
 * 1. Included credits (from plan)
 * 2. Bonus/promotional credits (use before they expire)
 * 3. Purchased credits (never expire, use last)
 */
export const CREDIT_USE_ORDER = ['included', 'bonus', 'purchased'] as const;

export type CreditType = (typeof CREDIT_USE_ORDER)[number];

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

export type AIModelTier = 'min' | 'medium' | 'max';

/**
 * Get base credit cost for AI reply by model tier
 */
export function getAIReplyBaseCost(modelTier: AIModelTier): number {
  switch (modelTier) {
    case 'min':
      return CREDITS_PER_AI_REPLY_MIN;
    case 'medium':
      return CREDITS_PER_AI_REPLY_MEDIUM;
    case 'max':
      return CREDITS_PER_AI_REPLY_MAX;
    default:
      return CREDITS_PER_AI_REPLY_MEDIUM; // Default to medium
  }
}

/**
 * Calculate total cost for an AI reply based on model tier and enabled tools
 */
export function calculateAIReplyCost(options: {
  modelTier: AIModelTier;
  webSearchEnabled?: boolean;
  docSearchEnabled?: boolean;
  memoryEnabled?: boolean;
}): number {
  let cost = getAIReplyBaseCost(options.modelTier);

  if (options.webSearchEnabled) {
    cost += CREDITS_PER_AI_REPLY_WEB_SEARCH;
  }

  if (options.docSearchEnabled) {
    cost += CREDITS_PER_AI_REPLY_DOC_SEARCH;
  }

  if (options.memoryEnabled) {
    cost += CREDITS_PER_AI_REPLY_MEMORY;
  }

  return cost;
}

/**
 * Get credit allocation for a specific plan
 */
export function getCreditAllocationForPlan(plan: keyof typeof PLAN_CREDIT_ALLOCATIONS): number {
  return PLAN_CREDIT_ALLOCATIONS[plan];
}

/**
 * Get credit allocation for LTD tier
 */
export function getCreditAllocationForLTDTier(tier: keyof typeof LTD_CREDIT_ALLOCATIONS): number {
  return LTD_CREDIT_ALLOCATIONS[tier];
}

/**
 * Find credit bundle by ID
 */
export function getCreditBundle(bundleId: CreditBundleId) {
  return CREDIT_BUNDLES.find((bundle) => bundle.id === bundleId);
}
