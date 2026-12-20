import { assertNever } from '@app/utils/assertNever';
import { LTD_PARTNERS } from '@app/constants/ltdPartners';
import { DEFAULT_LTD_WORKSPACE_LIMITS, LTDPartnerKey } from '@app/constants/limits';

import {
  WorkspaceSubscription,
  WorkspaceSubscriptionTier,
} from '../Workspace.types/WorkspaceSubscription';
import { LTDRedemptionCode, LTDTier } from '../Workspace.types/LTDRedemptionCode';
import { LTD_WORKSPACE_SUBSCRIPTION_DETAILS } from '../Workspace.constants/LTDWorkspaceSubscriptionDetails';

/**
 * Maps LTD tier to corresponding subscription tier
 * Based on the limits configuration:
 * - tier-1, tier-2 -> 'starter'
 * - tier-3, tier-4 -> 'pro'
 * - tier-5 -> 'max'
 */
export const mapLTDTierToSubscriptionTier = (
  ltdTier: LTDRedemptionCode
): WorkspaceSubscriptionTier => {
  switch (ltdTier.tier) {
    case 'tier-1':
    case 'tier-2':
      return 'starter';

    case 'tier-3':
      return 'pro';

    case 'tier-4':
      if (ltdTier.partner === LTD_PARTNERS.ROCKETHUB) {
        return 'max';
      }

      return 'pro';

    case 'tier-5':
      return 'max';

    default:
      return assertNever(ltdTier.tier);
  }
};

/**
 * Creates a lifetime subscription object from a redemption code
 */
export const createLTDSubscriptionFromRedemptionCode = (
  redemptionCode: LTDRedemptionCode
): WorkspaceSubscription => {
  const tier = mapLTDTierToSubscriptionTier(redemptionCode);

  return {
    ...LTD_WORKSPACE_SUBSCRIPTION_DETAILS,
    tier,
    ltd: {
      tier: redemptionCode.tier,
      partner: redemptionCode.partner,
      redemptionCode: redemptionCode.code,
    },
  };
};

/**
 * Checks if a subscription is a lifetime deal
 */
export const isLTDSubscription = (subscription: WorkspaceSubscription): boolean =>
  subscription.type === 'PAID_TIER' && subscription.ltd !== undefined;

/**
 * Gets the precise LTD tier from a subscription (if it's an LTD subscription)
 */
export const getLTDTierFromSubscription = (subscription: WorkspaceSubscription): LTDTier | null => {
  if (subscription.type !== 'PAID_TIER' || !subscription.ltd) {
    return null;
  }

  return subscription.ltd.tier;
};

/**
 * Validates that a partner key exists in the limits configuration
 */
export const isValidLTDPartner = (partner: string): partner is LTDPartnerKey =>
  partner in DEFAULT_LTD_WORKSPACE_LIMITS && partner !== 'default';

/**
 * Gets the appropriate limits structure for a partner with fallback to default
 */
export const getLTDPartnerLimits = (partner: string | null) => {
  if (!partner || !isValidLTDPartner(partner)) {
    throw new Error(
      `Invalid partner: '${partner}' is not configured in DEFAULT_LTD_WORKSPACE_LIMITS`
    );
  }

  return DEFAULT_LTD_WORKSPACE_LIMITS[partner];
};

/**
 * Validates that an LTD tier has proper configuration and returns its limits
 * Now supports partner-specific limits with fallback to default
 */
export const getLTDTierLimits = (ltdTier: LTDTier, partner: string) => {
  const partnerLimits = getLTDPartnerLimits(partner);

  const limits = partnerLimits.PAID_TIER[ltdTier];

  if (!limits) {
    throw new Error(
      `Invalid LTD tier configuration: '${ltdTier}' is not defined in DEFAULT_LTD_WORKSPACE_LIMITS${
        partner ? ` for partner '${partner}'` : ''
      }`
    );
  }

  return limits;
};

/**
 * Gets workspace limits for an LTD subscription with validation
 * Now supports partner-specific limits
 */
export const getLTDWorkspaceLimits = (subscription: WorkspaceSubscription) => {
  if (subscription.type !== 'PAID_TIER' || !subscription.ltd) {
    throw new Error('Subscription is not an LTD subscription');
  }

  if (!subscription.ltd.tier) {
    throw new Error('LTD tier is not defined');
  }

  const { partner } = subscription.ltd;

  return getLTDTierLimits(subscription.ltd.tier, partner);
};

/**
 * Validates that all LTD tiers have proper configuration for all partners
 * This can be used during application startup to catch configuration issues early
 */
export const validateAllLTDTiers = (): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];
  const tiers: LTDTier[] = ['tier-1', 'tier-2', 'tier-3', 'tier-4', 'tier-5'];
  const partners = Object.values(LTD_PARTNERS);

  for (let i = 0; i < partners.length; i += 1) {
    for (let j = 0; j < tiers.length; j += 1) {
      try {
        getLTDTierLimits(tiers[j], partners[i]);
      } catch (error) {
        errors.push(
          `${partners[i]}/${tiers[j]}: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
};

/**
 * Gets all available LTD partners
 */
export const getAvailableLTDPartners = (): string[] =>
  Object.keys(DEFAULT_LTD_WORKSPACE_LIMITS).filter((key) => key !== 'default');

/**
 * Gets partner-specific limits for debugging/admin purposes
 */
export const getPartnerSpecificLimits = (partner: string) => {
  if (!isValidLTDPartner(partner)) {
    throw new Error(
      `Invalid partner: '${partner}' is not configured in DEFAULT_LTD_WORKSPACE_LIMITS`
    );
  }

  return DEFAULT_LTD_WORKSPACE_LIMITS[partner];
};
