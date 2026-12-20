/**
 * Credit Purchase Policy
 *
 * These constants define the rules around credit purchases
 */

/**
 * Maximum credits that can be purchased per transaction
 * Set to Infinity for unlimited purchases
 */
export const MAX_CREDITS_PER_PURCHASE = Infinity;

/**
 * Maximum credits that can be purchased per month
 * Set to Infinity for unlimited monthly purchases
 */
export const MAX_CREDITS_PER_MONTH = Infinity;

/**
 * Whether there are any tier-based purchase limits
 * false = unlimited purchases for all tiers
 */
export const HAS_TIER_BASED_LIMITS = false;

/**
 * Tier-based purchase limits (if HAS_TIER_BASED_LIMITS = true)
 * Currently not used since we allow unlimited purchases
 */
export const TIER_PURCHASE_LIMITS = {
  starter: Infinity,
  pro: Infinity,
  max: Infinity,
  business: Infinity,
} as const;

/**
 * Get maximum purchase limit for a workspace tier
 * @returns Infinity (unlimited purchases)
 */
export function getMaxPurchaseLimit(tier: keyof typeof TIER_PURCHASE_LIMITS): number {
  if (!HAS_TIER_BASED_LIMITS) {
    return Infinity;
  }

  return TIER_PURCHASE_LIMITS[tier] || Infinity;
}
