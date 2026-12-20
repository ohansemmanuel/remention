import { firestore } from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { WorkspaceSharedService } from '@app/domains/Workspace/Workspace.service/WorkspaceSharedService';
import { getWorkspaceCreditLimit } from '@app/domains/Credits/Credits.utils/getWorkspaceCreditLimit';
import { getCurrentBillingPeriod } from '@app/domains/Credits/Credits.utils/getBillingPeriod';
import { nanoid } from 'nanoid';
import { redis } from '@app/utils/redis';
import { Logger } from 'tslog';
import { redisKeys } from '@app/constants/redisKeys';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { assertNever } from '@app/utils/assertNever';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import {
  CreditUsageDTO,
  CreditBalance,
  CreditCheckResult,
  CreditOperationType,
  CreditOperationDTO,
  WorkspaceCreditBalanceDTO,
} from '../Credits.types/CreditTypes';
import {
  WorkspaceNotFoundError,
  CreditDocumentError,
  InsufficientCreditsTransactionError,
} from '../Credits.errors';
import { UNLIMITED_CREDIT_BALANCE } from '../Credits.constants/UnlimitedCreditBalance';
import { CreditAnalyticsService } from './CreditAnalyticsService';
import { CreditNotificationService } from './CreditNotificationService';

initializeFirebaseAdmin();

const log = new Logger({ name: 'CreditService' });

/**
 * Centralized service for managing AI credits
 *
 * Features:
 * - Workspace-level credit tracking
 * - Firestore transactions for atomicity
 * - Redis caching for performance
 * - Credit reservation system
 * - Automatic refunds on failures
 */
export class CreditService {
  private static db = firestore();

  /**
   * Get Redis cache key for workspace credit balance
   */
  private static getWorkspaceCreditBalanceCacheKey(
    workspaceId: WorkspaceId,
    billingPeriod: string
  ): string {
    return redisKeys.credits.balance(workspaceId, billingPeriod);
  }

  /**
   * Get Firestore reference to workspace-level credit balance document
   * (persistent across all months)
   */
  private static getWorkspaceBalanceDocRef(workspaceId: WorkspaceId) {
    return this.db.collection('creditBalances').doc(workspaceId);
  }

  /**
   * Get Firestore reference to billing period credit usage document
   * @param billingPeriod - Format: DD-MM-YYYY (start of billing period)
   */
  private static getBillingPeriodUsageDocRef(workspaceId: WorkspaceId, billingPeriod: string) {
    return this.db.collection('ai_credits').doc(workspaceId).collection('usage').doc(billingPeriod);
  }

  /**
   * Get Firestore collection reference for credit operations log
   */
  private static getCreditOperationsCollectionRef(workspaceId: WorkspaceId) {
    return this.db.collection('ai_credits').doc(workspaceId).collection('operations');
  }

  // Cache TTL: 5 minutes
  private static CACHE_TTL = 60 * 5;

  /**
   * Get or initialize workspace-level credit balance
   * This balance persists across all months (purchased and bonus credits never expire)
   */
  private static async getOrInitializeWorkspaceCreditBalance(
    workspaceId: WorkspaceId
  ): Promise<WorkspaceCreditBalanceDTO> {
    const docRef = this.getWorkspaceBalanceDocRef(workspaceId);
    const doc = await docRef.get();

    if (doc.exists) {
      return doc.data() as WorkspaceCreditBalanceDTO;
    }

    // Initialize new workspace balance
    const now = Timestamp.now();
    const initialBalance: WorkspaceCreditBalanceDTO = {
      workspaceId,
      purchasedCreditsBalance: 0,
      bonusCreditsBalance: 0,
      createdAt: now,
      updatedAt: now,
    };

    await docRef.set(initialBalance);
    log.info('Initialized workspace credit balance', { workspaceId });

    return initialBalance;
  }

  /**
   * Initialize billing period credit usage document if it doesn't exist
   * Billing period usage only tracks consumption, not balances
   *
   * @param billingPeriod - Format: DD-MM-YYYY (start of billing period)
   */
  private static async initializeBillingPeriodUsageIfNeeded(
    workspaceId: WorkspaceId,
    billingPeriod: string,
    creditLimit: number
  ): Promise<void> {
    const docRef = this.getBillingPeriodUsageDocRef(workspaceId, billingPeriod);
    const doc = await docRef.get();

    if (!doc.exists) {
      const now = Timestamp.now();

      const initialData: CreditUsageDTO = {
        workspaceId,
        billingPeriod,
        includedCreditsLimit: creditLimit,
        includedCreditsUsed: 0,
        purchasedCreditsUsed: 0,
        bonusCreditsUsed: 0,
        breakdown: {
          mentions: 0,
          replies: 0,
          automations: 0,
        },
        createdAt: now,
        updatedAt: now,
      };

      await docRef.set(initialData);
      log.info('Initialized billing period credit usage', {
        workspaceId,
        billingPeriod,
        creditLimit,
      });
    }
  }

  /**
   * Clear Redis cache for workspace credit balance
   */
  private static async clearWorkspaceCreditBalanceCache(
    workspaceId: WorkspaceId,
    billingPeriod: string
  ): Promise<void> {
    const cacheKey = this.getWorkspaceCreditBalanceCacheKey(workspaceId, billingPeriod);
    await redis.del(cacheKey);
  }

  /**
   * Get current credit balance for a workspace
   * Returns combined view of workspace balance and billing period usage
   */
  public static async getWorkspaceCreditBalance(workspaceId: WorkspaceId): Promise<CreditBalance> {
    // Get workspace and calculate credit limit
    const workspace = await WorkspaceSharedService.getWorkspaceById(workspaceId);
    if (!workspace) {
      log.error('Workspace not found when fetching credit balance', { workspaceId });
      throw new WorkspaceNotFoundError(workspaceId);
    }

    // Self-hosted mode: credits are unlimited and never tracked
    if (!isBillingEnabled()) {
      return UNLIMITED_CREDIT_BALANCE;
    }

    const creditLimit = getWorkspaceCreditLimit(workspace.subscription);

    // Calculate billing period based on subscription anniversary date
    const billingPeriod = getCurrentBillingPeriod(workspace);
    const cacheKey = this.getWorkspaceCreditBalanceCacheKey(workspaceId, billingPeriod);

    // Try cache first
    const cached = await redis.get<CreditBalance>(cacheKey);
    if (cached) {
      return cached;
    }

    // Initialize billing period usage if needed
    await this.initializeBillingPeriodUsageIfNeeded(workspaceId, billingPeriod, creditLimit);

    // Fetch workspace balance and billing period usage
    const [workspaceBalance, usageDoc] = await Promise.all([
      this.getOrInitializeWorkspaceCreditBalance(workspaceId),
      this.getBillingPeriodUsageDocRef(workspaceId, billingPeriod).get(),
    ]);

    if (!usageDoc.exists) {
      log.error('Credit usage document not found', { workspaceId, billingPeriod });
      throw new CreditDocumentError(workspaceId, 'usage', billingPeriod);
    }

    const usage = usageDoc.data() as CreditUsageDTO;

    // Calculate remaining credits
    const includedRemaining = Math.max(0, usage.includedCreditsLimit - usage.includedCreditsUsed);

    // Workspace balance is already decremented when used, so just use it directly
    const purchasedRemaining = Math.max(0, workspaceBalance.purchasedCreditsBalance);
    const bonusRemaining = Math.max(0, workspaceBalance.bonusCreditsBalance);

    const total = includedRemaining + purchasedRemaining + bonusRemaining;

    const usagePercentage =
      usage.includedCreditsLimit > 0
        ? Math.min(100, (usage.includedCreditsUsed / usage.includedCreditsLimit) * 100)
        : 0;

    const balance: CreditBalance = {
      total,
      included: {
        limit: usage.includedCreditsLimit,
        used: usage.includedCreditsUsed,
        remaining: includedRemaining,
      },
      purchased: {
        balance: purchasedRemaining, // Already decremented when used
        used: usage.purchasedCreditsUsed, // Billing period usage for analytics only
      },
      bonus: {
        balance: bonusRemaining, // Already decremented when used
        used: usage.bonusCreditsUsed, // Billing period usage for analytics only
      },
      usagePercentage,
    };

    // Cache for 5 minutes
    await redis.set(cacheKey, balance, { ex: this.CACHE_TTL });

    return balance;
  }

  /**
   * Check if workspace has sufficient credits for an operation
   */
  public static async checkWorkspaceHasSufficientCredits(
    workspaceId: WorkspaceId,
    creditsNeeded: number
  ): Promise<CreditCheckResult> {
    try {
      const balance = await this.getWorkspaceCreditBalance(workspaceId);

      if (balance.total >= creditsNeeded) {
        return { available: true, balance };
      }

      return {
        available: false,
        reason: 'insufficient_credits',
        balance,
      };
    } catch (error) {
      log.error('Error checking workspace credits', { workspaceId, error });
      return {
        available: false,
        reason: 'workspace_not_found',
      };
    }
  }

  /**
   * Reserve credits for an AI operation (step 1 of 2-phase commit)
   *
   * Atomically reserves credits before the operation executes,
   * preventing race conditions. If operation fails, credits can be refunded.
   */
  public static async reserveCreditsForOperation(params: {
    workspaceId: WorkspaceId;
    creditsAmount: number;
    operationType: CreditOperationType;
    context?: {
      mentionId?: string;
      projectId?: string;
      automationId?: string;
      workflowRunId?: string;
      nodeId?: string;
    };
  }): Promise<
    | { success: true; operationId: string }
    | { success: false; reason: string; balance?: CreditBalance }
  > {
    const { workspaceId, creditsAmount, operationType, context } = params;

    // Get workspace and calculate credit limit
    const workspace = await WorkspaceSharedService.getWorkspaceById(workspaceId);
    if (!workspace) {
      return {
        success: false,
        reason: 'workspace_not_found',
      };
    }

    // Self-hosted mode: nothing to reserve. confirm/refund are no-ops for this id too
    if (!isBillingEnabled()) {
      return { success: true, operationId: nanoid() };
    }

    const creditLimit = getWorkspaceCreditLimit(workspace.subscription);

    // Calculate billing period based on subscription anniversary date
    const billingPeriod = getCurrentBillingPeriod(workspace);

    // Initialize if needed
    await this.initializeBillingPeriodUsageIfNeeded(workspaceId, billingPeriod, creditLimit);

    const operationId = nanoid();

    try {
      // Use Firestore transaction for atomicity
      await this.db.runTransaction(async (transaction) => {
        const balanceRef = this.getWorkspaceBalanceDocRef(workspaceId);
        const usageRef = this.getBillingPeriodUsageDocRef(workspaceId, billingPeriod);

        const [balanceDoc, usageDoc] = await Promise.all([
          transaction.get(balanceRef),
          transaction.get(usageRef),
        ]);

        if (!balanceDoc.exists) {
          log.error('Workspace balance document not found in transaction', { workspaceId });
          throw new CreditDocumentError(workspaceId, 'balance');
        }

        if (!usageDoc.exists) {
          log.error('Billing period usage document not found in transaction', {
            workspaceId,
            billingPeriod,
          });
          throw new CreditDocumentError(workspaceId, 'usage', billingPeriod);
        }

        const balance = balanceDoc.data() as WorkspaceCreditBalanceDTO;
        const usage = usageDoc.data() as CreditUsageDTO;

        // Calculate available credits
        const includedAvailable = Math.max(
          0,
          usage.includedCreditsLimit - usage.includedCreditsUsed
        );
        // Workspace balance is already decremented when used, so use it directly
        const purchasedAvailable = Math.max(0, balance.purchasedCreditsBalance);
        const bonusAvailable = Math.max(0, balance.bonusCreditsBalance);
        const totalAvailable = includedAvailable + purchasedAvailable + bonusAvailable;

        // Check if sufficient credits
        if (totalAvailable < creditsAmount) {
          log.warn('Insufficient credits in transaction', {
            workspaceId,
            creditsNeeded: creditsAmount,
            creditsAvailable: totalAvailable,
            breakdown: {
              included: includedAvailable,
              purchased: purchasedAvailable,
              bonus: bonusAvailable,
            },
          });
          throw new InsufficientCreditsTransactionError(totalAvailable, creditsAmount);
        }

        // Deduct credits in order: included → bonus → purchased
        // Rationale: Use bonus first (might expire), purchased last (never expire)
        let remaining = creditsAmount;
        const creditBreakdown = { included: 0, purchased: 0, bonus: 0 };

        // 1. Use included credits first
        if (remaining > 0 && includedAvailable > 0) {
          const toUse = Math.min(remaining, includedAvailable);
          creditBreakdown.included = toUse;
          remaining -= toUse;
        }

        // 2. Use bonus/promotional credits second (might expire)
        if (remaining > 0 && bonusAvailable > 0) {
          const toUse = Math.min(remaining, bonusAvailable);
          creditBreakdown.bonus = toUse;
          remaining -= toUse;
        }

        // 3. Use purchased credits last (never expire)
        if (remaining > 0 && purchasedAvailable > 0) {
          const toUse = Math.min(remaining, purchasedAvailable);
          creditBreakdown.purchased = toUse;
          remaining -= toUse;
        }

        // Update billing period usage document AND workspace balance
        const breakdownField = this.getOperationBreakdownField(operationType);

        // Update billing period usage (for analytics/reporting)
        transaction.update(usageRef, {
          includedCreditsUsed: firestore.FieldValue.increment(creditBreakdown.included),
          purchasedCreditsUsed: firestore.FieldValue.increment(creditBreakdown.purchased),
          bonusCreditsUsed: firestore.FieldValue.increment(creditBreakdown.bonus),
          [`breakdown.${breakdownField}`]: firestore.FieldValue.increment(creditsAmount),
          updatedAt: Timestamp.now(),
        });

        // Decrement workspace balance for purchased/bonus credits (so they persist correctly)
        if (creditBreakdown.purchased > 0 || creditBreakdown.bonus > 0) {
          transaction.update(balanceRef, {
            purchasedCreditsBalance: firestore.FieldValue.increment(-creditBreakdown.purchased),
            bonusCreditsBalance: firestore.FieldValue.increment(-creditBreakdown.bonus),
            updatedAt: Timestamp.now(),
          });
        }

        // Create operation log
        const operationRef = this.getCreditOperationsCollectionRef(workspaceId).doc(operationId);

        const operationData: CreditOperationDTO = {
          operationId,
          workspaceId,
          operationType,
          creditsAmount,
          status: 'reserved',
          creditBreakdown,
          context,
          createdAt: Timestamp.now(),
        };

        transaction.set(operationRef, operationData);
      });

      // Clear cache
      await this.clearWorkspaceCreditBalanceCache(workspaceId, billingPeriod);

      log.info('Credits reserved for operation', {
        workspaceId,
        operationId,
        creditsAmount,
        operationType,
        billingPeriod,
      });

      // Check if credits are now low (< 10%) and track if so
      this.checkAndTrackLowCredits(workspace, workspaceId, billingPeriod).catch((trackError) => {
        log.error('Failed to check/track low credits', { workspaceId, trackError });
      });

      return { success: true, operationId };
    } catch (error: any) {
      if (error instanceof InsufficientCreditsTransactionError) {
        const balance = await this.getWorkspaceCreditBalance(workspaceId);
        log.warn('Insufficient credits for operation', {
          workspaceId,
          creditsNeeded: creditsAmount,
          creditsAvailable: error.availableCredits,
          operationType,
          billingPeriod,
        });

        // Track credit exhaustion event (async, don't await)
        this.trackCreditExhaustion(
          workspace,
          workspaceId,
          billingPeriod,
          operationType,
          creditsAmount,
          balance
        ).catch((trackError) => {
          log.error('Failed to track credit exhaustion', { workspaceId, trackError });
        });

        // Send credits exhausted email notification (async, throttled internally to once per 30 days)
        CreditNotificationService.sendCreditsExhaustedEmail(workspaceId)
          .then((result) => {
            log.info('Credits exhausted email result', {
              workspaceId,
              sent: result.sent,
              reason: result.reason,
            });
          })
          .catch((emailError) => {
            log.error('Failed to send credits exhausted email', {
              workspaceId,
              error: emailError instanceof Error ? emailError.message : 'Unknown error',
            });
          });

        return { success: false, reason: 'insufficient_credits', balance };
      }

      if (error instanceof CreditDocumentError) {
        log.error('Credit document error during reservation', {
          workspaceId,
          documentType: error.documentType,
          error: error.message,
        });
        return { success: false, reason: 'document_not_found' };
      }

      log.error('Error reserving credits for operation', {
        workspaceId,
        creditsAmount,
        operationType,
        billingPeriod,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });
      return { success: false, reason: 'transaction_failed' };
    }
  }

  /**
   * Confirm credit reservation (step 2 of 2-phase commit - operation succeeded)
   */
  public static async confirmCreditReservation(
    workspaceId: WorkspaceId,
    operationId: string
  ): Promise<void> {
    // Self-hosted mode: no operation was recorded by reserveCreditsForOperation
    if (!isBillingEnabled()) {
      return;
    }

    try {
      const operationRef = this.getCreditOperationsCollectionRef(workspaceId).doc(operationId);

      await operationRef.update({
        status: 'confirmed',
        confirmedAt: Timestamp.now(),
      });

      log.info('Credit reservation confirmed', { workspaceId, operationId });
    } catch (error) {
      log.error('Error confirming credit reservation', { workspaceId, operationId, error });
    }
  }

  /**
   * Refund reserved credits (operation failed)
   */
  public static async refundCreditReservation(
    workspaceId: WorkspaceId,
    operationId: string,
    errorMessage?: string
  ): Promise<void> {
    // Self-hosted mode: no operation was recorded by reserveCreditsForOperation
    if (!isBillingEnabled()) {
      return;
    }

    // Get workspace to calculate billing period
    const workspace = await WorkspaceSharedService.getWorkspaceById(workspaceId);
    if (!workspace) {
      log.error('Workspace not found when refunding credits', { workspaceId, operationId });
      throw new WorkspaceNotFoundError(workspaceId);
    }

    const billingPeriod = getCurrentBillingPeriod(workspace);

    try {
      await this.db.runTransaction(async (transaction) => {
        const operationRef = this.getCreditOperationsCollectionRef(workspaceId).doc(operationId);
        const operationDoc = await transaction.get(operationRef);

        if (!operationDoc.exists) {
          log.error('Credit operation not found during refund', { workspaceId, operationId });
          throw new CreditDocumentError(workspaceId, 'operation');
        }

        const operation = operationDoc.data() as CreditOperationDTO;

        if (operation.status !== 'reserved') {
          log.warn('Credit operation already processed, skipping refund', {
            workspaceId,
            operationId,
            currentStatus: operation.status,
          });
          return;
        }

        // Refund credits to billing period usage
        const usageRef = this.getBillingPeriodUsageDocRef(workspaceId, billingPeriod);

        transaction.update(usageRef, {
          includedCreditsUsed: firestore.FieldValue.increment(-operation.creditBreakdown.included),
          purchasedCreditsUsed: firestore.FieldValue.increment(
            -operation.creditBreakdown.purchased
          ),
          bonusCreditsUsed: firestore.FieldValue.increment(-operation.creditBreakdown.bonus),
          [`breakdown.${this.getOperationBreakdownField(operation.operationType)}`]:
            firestore.FieldValue.increment(-operation.creditsAmount),
          updatedAt: Timestamp.now(),
        });

        // Refund workspace balance for purchased/bonus credits
        if (operation.creditBreakdown.purchased > 0 || operation.creditBreakdown.bonus > 0) {
          const balanceRef = this.getWorkspaceBalanceDocRef(workspaceId);
          transaction.update(balanceRef, {
            purchasedCreditsBalance: firestore.FieldValue.increment(
              operation.creditBreakdown.purchased
            ),
            bonusCreditsBalance: firestore.FieldValue.increment(operation.creditBreakdown.bonus),
            updatedAt: Timestamp.now(),
          });
        }

        // Update operation status
        transaction.update(operationRef, {
          status: 'refunded',
          refundedAt: Timestamp.now(),
          errorMessage,
        });
      });

      // Clear cache
      await this.clearWorkspaceCreditBalanceCache(workspaceId, billingPeriod);

      log.info('Credit reservation refunded', { workspaceId, operationId, billingPeriod });
    } catch (error) {
      log.error('Error refunding credit reservation - manual intervention may be required', {
        workspaceId,
        operationId,
        billingPeriod,
        errorMessage,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });

      // Re-throw the error so the caller knows the refund failed
      // This is critical - if we can't refund, we need to know about it
      throw error;
    }
  }

  /**
   * Add purchased credits to workspace
   * Updates workspace-level balance (persists across all billing periods)
   */
  public static async addPurchasedCreditsToWorkspace(
    workspaceId: WorkspaceId,
    creditsAmount: number
  ): Promise<void> {
    // Get workspace to calculate billing period for cache invalidation
    const workspace = await WorkspaceSharedService.getWorkspaceById(workspaceId);
    if (!workspace) {
      log.error('Workspace not found when adding purchased credits', { workspaceId });
      throw new WorkspaceNotFoundError(workspaceId);
    }

    const billingPeriod = getCurrentBillingPeriod(workspace);

    // Initialize workspace balance if needed
    await this.getOrInitializeWorkspaceCreditBalance(workspaceId);

    const balanceRef = this.getWorkspaceBalanceDocRef(workspaceId);

    await balanceRef.update({
      purchasedCreditsBalance: firestore.FieldValue.increment(creditsAmount),
      updatedAt: Timestamp.now(),
    });

    // Clear cache
    await this.clearWorkspaceCreditBalanceCache(workspaceId, billingPeriod);

    log.info('Purchased credits added to workspace balance', {
      workspaceId,
      creditsAmount,
      billingPeriod,
    });
  }

  /**
   * Add bonus/promotional credits to workspace
   * Updates workspace-level balance (persists across all billing periods)
   */
  public static async addBonusCreditsToWorkspace(
    workspaceId: WorkspaceId,
    creditsAmount: number,
    reason: string
  ): Promise<void> {
    // Get workspace to calculate billing period for cache invalidation
    const workspace = await WorkspaceSharedService.getWorkspaceById(workspaceId);
    if (!workspace) {
      log.error('Workspace not found when adding bonus credits', { workspaceId });
      throw new WorkspaceNotFoundError(workspaceId);
    }

    const billingPeriod = getCurrentBillingPeriod(workspace);

    // Initialize workspace balance if needed
    await this.getOrInitializeWorkspaceCreditBalance(workspaceId);

    const balanceRef = this.getWorkspaceBalanceDocRef(workspaceId);

    await balanceRef.update({
      bonusCreditsBalance: firestore.FieldValue.increment(creditsAmount),
      updatedAt: Timestamp.now(),
    });

    // Clear cache
    await this.clearWorkspaceCreditBalanceCache(workspaceId, billingPeriod);

    log.info('Bonus credits added to workspace balance', {
      workspaceId,
      creditsAmount,
      reason,
      billingPeriod,
    });
  }

  /**
   * Get breakdown field name for operation type
   * Maps operation types to their corresponding breakdown field
   */
  private static getOperationBreakdownField(operationType: CreditOperationType): string {
    switch (operationType) {
      case 'mention_enrichment':
      case 'mention_fetch':
        return 'mentions';
      case 'ai_reply_generation':
        return 'replies';
      case 'automation_generate_text':
      case 'automation_guardrail':
      case 'automation_humaniser':
      case 'automation_post_reply':
        return 'automations';
      default:
        return assertNever(operationType);
    }
  }

  /**
   * Initialize a fresh billing period for a workspace
   *
   * This should be called when:
   * - User upgrades/downgrades their subscription
   * - User converts from trial to paid
   * - User's subscription renews
   *
   * Creates a new billing period usage document with fresh credit allocation
   * based on the new/current subscription plan.
   *
   * @param workspace - The workspace with updated subscription
   * @returns The new billing period key
   */
  public static async initializeFreshBillingPeriod(
    workspace: Workspace
  ): Promise<{ billingPeriod: string; creditLimit: number }> {
    const creditLimit = getWorkspaceCreditLimit(workspace.subscription);
    const billingPeriod = getCurrentBillingPeriod(workspace);

    // Force create a new billing period document (even if one exists for this period)
    // This handles the case where user upgrades mid-period
    const docRef = this.getBillingPeriodUsageDocRef(workspace.id, billingPeriod);
    const now = Timestamp.now();

    const usageData: CreditUsageDTO = {
      workspaceId: workspace.id,
      billingPeriod,
      includedCreditsLimit: creditLimit,
      includedCreditsUsed: 0,
      purchasedCreditsUsed: 0,
      bonusCreditsUsed: 0,
      breakdown: {
        mentions: 0,
        replies: 0,
        automations: 0,
      },
      createdAt: now,
      updatedAt: now,
    };

    await docRef.set(usageData);

    // Clear cache for this billing period
    await this.clearWorkspaceCreditBalanceCache(workspace.id, billingPeriod);

    log.info('Initialized fresh billing period for workspace', {
      workspaceId: workspace.id,
      billingPeriod,
      creditLimit,
      subscriptionType: workspace.subscription.type,
      ...(workspace.subscription.type === 'PAID_TIER' && {
        tier: workspace.subscription.tier,
        ltd: !!workspace.subscription.ltd,
      }),
    });

    return { billingPeriod, creditLimit };
  }

  // ============================================================================
  // ANALYTICS HELPERS
  // ============================================================================

  /**
   * Track credit exhaustion event (called when reservation fails due to insufficient credits)
   */
  private static async trackCreditExhaustion(
    workspace: Workspace,
    workspaceId: WorkspaceId,
    billingPeriod: string,
    operationType: CreditOperationType,
    creditsRequested: number,
    balance: CreditBalance
  ): Promise<void> {
    try {
      const usageDoc = await this.getBillingPeriodUsageDocRef(workspaceId, billingPeriod).get();

      if (!usageDoc.exists) {
        log.warn('Could not get usage doc for exhaustion tracking', { workspaceId, billingPeriod });
        return;
      }

      const usage = usageDoc.data() as CreditUsageDTO;

      await CreditAnalyticsService.trackCreditExhausted({
        workspace,
        usage,
        purchasedCreditsRemaining: balance.purchased.balance,
        bonusCreditsRemaining: balance.bonus.balance,
        triggerOperation: operationType,
        creditsRequested,
      });
    } catch (error) {
      log.error('Error in trackCreditExhaustion', {
        workspaceId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Check if credits are low (< 10%) and track if so
   */
  private static async checkAndTrackLowCredits(
    workspace: Workspace,
    workspaceId: WorkspaceId,
    billingPeriod: string
  ): Promise<void> {
    try {
      const balance = await this.getWorkspaceCreditBalance(workspaceId);

      // Check if included credits are below 10%
      const percentageRemaining =
        balance.included.limit > 0
          ? (balance.included.remaining / balance.included.limit) * 100
          : 100;

      if (percentageRemaining > 10) {
        return; // Not low yet
      }

      const usageDoc = await this.getBillingPeriodUsageDocRef(workspaceId, billingPeriod).get();

      if (!usageDoc.exists) {
        return;
      }

      const usage = usageDoc.data() as CreditUsageDTO;

      await CreditAnalyticsService.trackCreditLow({
        workspace,
        usage,
        includedCreditsRemaining: balance.included.remaining,
        totalCreditsRemaining: balance.total,
      });
    } catch (error) {
      log.error('Error in checkAndTrackLowCredits', {
        workspaceId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }
}
