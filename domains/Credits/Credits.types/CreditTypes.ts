import { Timestamp } from 'firebase-admin/firestore';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { UserId } from '@app/domains/User/User.types/UserId';

/**
 * Credit type identifier
 */
export type CreditType = 'included' | 'purchased' | 'bonus';

/**
 * Credit operation type constants
 * Use these instead of string literals for type safety
 */
export const CREDIT_OPERATION_TYPES = {
  MENTION_FETCH: 'mention_fetch',
  MENTION_ENRICHMENT: 'mention_enrichment',
  AI_REPLY_GENERATION: 'ai_reply_generation',
  AUTOMATION_GENERATE_TEXT: 'automation_generate_text',
  AUTOMATION_GUARDRAIL: 'automation_guardrail',
  AUTOMATION_HUMANISER: 'automation_humaniser',
  AUTOMATION_POST_REPLY: 'automation_post_reply',
} as const;

/**
 * Operation type that consumes credits
 */
export type CreditOperationType =
  (typeof CREDIT_OPERATION_TYPES)[keyof typeof CREDIT_OPERATION_TYPES];

/**
 * Status of a credit operation
 */
export type CreditOperationStatus = 'reserved' | 'confirmed' | 'refunded' | 'failed';

/**
 * Workspace-level credit balance (persistent across all billing periods)
 * Billing period usage is tracked separately for each period
 */
export interface WorkspaceCreditBalanceDTO {
  workspaceId: WorkspaceId;

  // Purchased credits (never expire, carried forward indefinitely)
  purchasedCreditsBalance: number;

  // Bonus/promotional credits (never expire, carried forward indefinitely)
  bonusCreditsBalance: number;

  updatedAt: Timestamp;
  createdAt: Timestamp;
}

/**
 * Credit usage for a specific billing period
 * Used for analytics and reporting only
 *
 * Billing periods are aligned to user's subscription anniversary date:
 * - PAID_TIER: Anchored to renewsAt date from LemonSqueezy
 * - PAID_TIER + LTD: Anchored to workspace creation date
 * - NO_CC_TRIAL: Anchored to workspace creation date
 */
export interface CreditUsageDTO {
  workspaceId: WorkspaceId;
  billingPeriod: string; // Format: "DD-MM-YYYY" (start of billing period)

  // Included credits (from plan) - used for balance calculation
  includedCreditsLimit: number;
  includedCreditsUsed: number;

  // Billing period consumption tracking (for analytics/reporting only)
  // Balance is tracked in WorkspaceCreditBalanceDTO
  purchasedCreditsUsed: number; // How many purchased credits used this billing period
  bonusCreditsUsed: number; // How many bonus credits used this billing period

  // Breakdown by operation type
  breakdown: {
    mentions: number;
    replies: number;
    automations: number;
  };

  updatedAt: Timestamp;
  createdAt: Timestamp;
}

/**
 * Purchase status
 */
export type PurchaseStatus = 'pending' | 'completed' | 'failed' | 'refunded';

/**
 * Credit purchase record
 */
export interface CreditPurchaseDTO {
  purchaseId: string;
  workspaceId: WorkspaceId;
  userId: UserId; // Who made the purchase

  // Purchase details
  bundleId: string;
  creditsAmount: number;
  priceUsd: number;
  currency: string; // "USD"

  // Payment provider details
  paymentProvider: 'lemonsqueezy' | 'stripe';
  paymentId: string; // External payment ID
  paymentUrl?: string;

  // Status
  status: PurchaseStatus;

  // Timestamps
  createdAt: Timestamp;
  completedAt?: Timestamp;
  failedAt?: Timestamp;
}

/**
 * Credit operation log entry
 */
export interface CreditOperationDTO {
  operationId: string;
  workspaceId: WorkspaceId;

  // Operation details
  operationType: CreditOperationType;
  creditsAmount: number;
  status: CreditOperationStatus;

  // Credit breakdown (which types were used)
  creditBreakdown: {
    included: number;
    purchased: number;
    bonus: number;
  };

  // Context (for debugging/support)
  context?: {
    mentionId?: string;
    projectId?: string;
    automationId?: string;
    workflowRunId?: string;
    nodeId?: string;
  };

  // Timestamps
  createdAt: Timestamp;
  confirmedAt?: Timestamp;
  refundedAt?: Timestamp;
  failedAt?: Timestamp;

  // Error info if failed
  errorMessage?: string;
}

/**
 * Credit balance summary
 */
export interface CreditBalance {
  total: number;
  included: {
    limit: number;
    used: number;
    remaining: number;
  };
  purchased: {
    balance: number;
    used: number;
  };
  bonus: {
    balance: number;
    used: number;
  };
  usagePercentage: number; // 0-100
}

/**
 * Credit reservation (for atomic operations)
 */
export interface CreditReservation {
  reservationId: string;
  workspaceId: WorkspaceId;
  creditsAmount: number;
  operationType: CreditOperationType;
  expiresAt: Timestamp;
  createdAt: Timestamp;
}

/**
 * Credit usage check result
 */
export type CreditCheckResult =
  | { available: true; balance: CreditBalance }
  | {
      available: false;
      reason: 'insufficient_credits' | 'no_active_subscription' | 'workspace_not_found';
      balance?: CreditBalance;
    };
