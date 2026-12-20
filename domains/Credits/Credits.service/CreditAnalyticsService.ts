import { Logger } from 'tslog';
import { differenceInDays } from 'date-fns';

import { redis } from '@app/utils/redis';
import { redisKeys } from '@app/constants/redisKeys';
import { AxiomClient, AXIOM_CREDITS_DATASET_NAME } from '@app/utils/axiom';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import {
  CreditExhaustedEvent,
  CreditLowEvent,
  CreditPurchasedEvent,
} from '@app/domains/Analytics/Analytics.types/AxiomEvents';
import { CreditOperationType, CreditUsageDTO } from '../Credits.types/CreditTypes';

const log = new Logger({ name: 'CreditAnalyticsService' });

/**
 * Service for tracking credit-related analytics events
 *
 * Events tracked:
 * - credits.exhausted: When a workspace runs out of credits
 * - credits.low: When credits drop below 10% (fires every time for full visibility)
 * - credits.purchased: When credits are topped up
 */
export class CreditAnalyticsService {
  /**
   * Track when a workspace exhausts their credits
   */
  public static async trackCreditExhausted(params: {
    workspace: Workspace;
    usage: CreditUsageDTO;
    purchasedCreditsRemaining: number;
    bonusCreditsRemaining: number;
    triggerOperation: CreditOperationType;
    creditsRequested: number;
  }): Promise<void> {
    const {
      workspace,
      usage,
      purchasedCreditsRemaining,
      bonusCreditsRemaining,
      triggerOperation,
      creditsRequested,
    } = params;

    try {
      const { planType, isLTD, ltdTier } = this.extractPlanInfo(workspace);
      const { daysIntoPeriod, totalDays } = this.calculateBillingTiming(workspace, usage);

      const event: CreditExhaustedEvent = {
        event_type: 'credits.exhausted',
        workspace_id: workspace.id,
        timestamp: new Date().toISOString(),

        // Plan context
        plan_type: planType,
        subscription_type: workspace.subscription.type,
        is_ltd: isLTD,
        ltd_tier: ltdTier,
        included_credits_limit: usage.includedCreditsLimit,

        // Usage at exhaustion
        total_credits_used:
          usage.includedCreditsUsed + usage.purchasedCreditsUsed + usage.bonusCreditsUsed,
        mention_credits_used: usage.breakdown.mentions,
        reply_credits_used: usage.breakdown.replies,
        automation_credits_used: usage.breakdown.automations,
        purchased_credits_remaining: purchasedCreditsRemaining,
        bonus_credits_remaining: bonusCreditsRemaining,

        // Timing
        days_into_billing_period: daysIntoPeriod,
        billing_period_total_days: totalDays,
        day_of_week: new Date().getDay(),

        // Trigger
        trigger_operation: triggerOperation,
        credits_requested: creditsRequested,
      };

      await AxiomClient.ingest(event, AXIOM_CREDITS_DATASET_NAME);

      // Store last exhaustion timestamp for purchase correlation
      await redis.set(
        redisKeys.creditAnalytics.lastExhausted(workspace.id),
        new Date().toISOString(),
        { ex: 90 * 24 * 60 * 60 } // 90 days
      );

      log.info('Tracked credit exhaustion event', {
        workspaceId: workspace.id,
        planType,
        isLTD,
        daysIntoPeriod,
        triggerOperation,
      });
    } catch (error) {
      log.error('Failed to track credit exhaustion', {
        workspaceId: workspace.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      // Don't throw - analytics shouldn't break the main flow
    }
  }

  /**
   * Track when credits drop below 10%
   * Fires every time - no throttling so we can see frequency in analytics
   */
  public static async trackCreditLow(params: {
    workspace: Workspace;
    usage: CreditUsageDTO;
    includedCreditsRemaining: number;
    totalCreditsRemaining: number;
  }): Promise<void> {
    const { workspace, usage, includedCreditsRemaining, totalCreditsRemaining } = params;

    try {
      const { planType, isLTD, ltdTier } = this.extractPlanInfo(workspace);
      const { daysIntoPeriod, totalDays } = this.calculateBillingTiming(workspace, usage);
      const includedPercentageRemaining =
        usage.includedCreditsLimit > 0
          ? (includedCreditsRemaining / usage.includedCreditsLimit) * 100
          : 0;

      const event: CreditLowEvent = {
        event_type: 'credits.low',
        workspace_id: workspace.id,
        timestamp: new Date().toISOString(),

        // Plan context
        plan_type: planType,
        subscription_type: workspace.subscription.type,
        is_ltd: isLTD,
        ltd_tier: ltdTier,

        // Included credits (monthly allocation)
        included_credits_limit: usage.includedCreditsLimit,
        included_credits_remaining: includedCreditsRemaining,
        included_percentage_remaining: Math.round(includedPercentageRemaining * 10) / 10,

        // Total credits (included + purchased + bonus)
        total_credits_remaining: totalCreditsRemaining,

        // Timing
        days_into_billing_period: daysIntoPeriod,
        billing_period_total_days: totalDays,
      };

      await AxiomClient.ingest(event, AXIOM_CREDITS_DATASET_NAME);

      log.info('Tracked low credit event', {
        workspaceId: workspace.id,
        includedCreditsRemaining,
        totalCreditsRemaining,
        includedPercentageRemaining,
      });
    } catch (error) {
      log.error('Failed to track low credit event', {
        workspaceId: workspace.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Track when credits are purchased
   */
  public static async trackCreditPurchased(params: {
    workspaceId: WorkspaceId;
    bundleId: string;
    creditsAmount: number;
    priceUsd: number;
  }): Promise<void> {
    const { workspaceId, bundleId, creditsAmount, priceUsd } = params;

    try {
      // Check if they were exhausted recently
      const lastExhaustedStr = await redis.get<string>(
        redisKeys.creditAnalytics.lastExhausted(workspaceId)
      );

      let wasExhausted = false;
      let daysSinceExhaustion: number | null = null;

      if (lastExhaustedStr) {
        wasExhausted = true;
        const lastExhausted = new Date(lastExhaustedStr);
        daysSinceExhaustion = differenceInDays(new Date(), lastExhausted);
      }

      const event: CreditPurchasedEvent = {
        event_type: 'credits.purchased',
        workspace_id: workspaceId,
        timestamp: new Date().toISOString(),

        // Purchase details
        bundle_id: bundleId,
        credits_amount: creditsAmount,
        price_usd: priceUsd,

        // Context
        was_exhausted: wasExhausted,
        days_since_last_exhaustion: daysSinceExhaustion,
      };

      await AxiomClient.ingest(event, AXIOM_CREDITS_DATASET_NAME);

      log.info('Tracked credit purchase event', {
        workspaceId,
        bundleId,
        creditsAmount,
        wasExhausted,
        daysSinceExhaustion,
      });
    } catch (error) {
      log.error('Failed to track credit purchase', {
        workspaceId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Extract plan information from workspace
   */
  private static extractPlanInfo(workspace: Workspace): {
    planType: 'starter' | 'pro' | 'max' | 'business';
    isLTD: boolean;
    ltdTier: string | null;
  } {
    if (workspace.subscription.type === 'NO_CC_TRIAL') {
      return { planType: 'starter', isLTD: false, ltdTier: null };
    }

    const isLTD = !!workspace.subscription.ltd;
    const ltdTier = workspace.subscription.ltd?.tier || null;
    const planType = workspace.subscription.tier as 'starter' | 'pro' | 'max' | 'business';

    return { planType, isLTD, ltdTier };
  }

  /**
   * Calculate days into billing period
   */
  private static calculateBillingTiming(
    workspace: Workspace,
    usage: CreditUsageDTO
  ): {
    daysIntoPeriod: number;
    totalDays: number;
  } {
    try {
      // Parse billing period (format: DD-MM-YYYY)
      const [day, month, year] = usage.billingPeriod.split('-').map(Number);
      const periodStart = new Date(year, month - 1, day);
      const now = new Date();

      const daysIntoPeriod = differenceInDays(now, periodStart);

      // Assume 30-day billing periods (most common)
      const totalDays = 30;

      return { daysIntoPeriod, totalDays };
    } catch {
      return { daysIntoPeriod: 0, totalDays: 30 };
    }
  }
}
