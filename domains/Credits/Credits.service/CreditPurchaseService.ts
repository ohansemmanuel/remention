import { firestore } from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';
import { nanoid } from 'nanoid';
import { Logger } from 'tslog';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { UserId } from '@app/domains/User/User.types/UserId';
import { CREDIT_BUNDLES, CreditBundleId } from '@app/constants/credits';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { CreditPurchaseDTO, PurchaseStatus } from '../Credits.types/CreditTypes';
import { CreditService } from './CreditService';
import { CreditAnalyticsService } from './CreditAnalyticsService';

initializeFirebaseAdmin();

const log = new Logger({ name: 'CreditPurchaseService' });

/**
 * Service for managing credit purchases
 */
export class CreditPurchaseService {
  private static db = firestore();

  /**
   * Get purchase collection reference for a workspace
   */
  private static getPurchasesCollectionRef(workspaceId: WorkspaceId) {
    return this.db.collection('ai_credits').doc(workspaceId).collection('purchases');
  }

  /**
   * Create a pending purchase record
   * This is called before sending user to LemonSqueezy checkout
   */
  public static async createPendingPurchase(params: {
    workspaceId: WorkspaceId;
    userId: UserId;
    bundleId: CreditBundleId;
  }): Promise<{ purchaseId: string; bundle: (typeof CREDIT_BUNDLES)[number] }> {
    const { workspaceId, userId, bundleId } = params;

    const bundle = CREDIT_BUNDLES.find((b) => b.id === bundleId);

    if (!bundle) {
      throw new Error(`Invalid bundle ID: ${bundleId}`);
    }

    const purchaseId = nanoid();
    const now = Timestamp.now();

    const purchase: CreditPurchaseDTO = {
      purchaseId,
      workspaceId,
      userId,
      bundleId,
      creditsAmount: bundle.credits,
      priceUsd: bundle.priceUsd,
      currency: 'USD',
      paymentProvider: 'lemonsqueezy',
      paymentId: '', // Will be updated by webhook
      status: 'pending',
      createdAt: now,
    };

    await this.getPurchasesCollectionRef(workspaceId).doc(purchaseId).set(purchase);

    log.info('Created pending purchase', { purchaseId, workspaceId, bundleId });

    return { purchaseId, bundle };
  }

  /**
   * Complete a purchase (called by webhook)
   * Adds credits to workspace and updates purchase status
   */
  public static async completePurchase(params: {
    purchaseId: string;
    workspaceId: WorkspaceId;
    paymentId: string;
    paymentUrl?: string;
  }): Promise<{ success: boolean; error?: string }> {
    const { purchaseId, workspaceId, paymentId, paymentUrl } = params;

    try {
      const purchaseRef = this.getPurchasesCollectionRef(workspaceId).doc(purchaseId);
      const purchaseDoc = await purchaseRef.get();

      if (!purchaseDoc.exists) {
        log.error('Purchase not found', { purchaseId, workspaceId });
        return { success: false, error: 'Purchase not found' };
      }

      const purchase = purchaseDoc.data() as CreditPurchaseDTO;

      if (purchase.status === 'completed') {
        log.warn('Purchase already completed', { purchaseId, workspaceId });
        return { success: true }; // Already processed, return success
      }

      // Add purchased credits to workspace
      await CreditService.addPurchasedCreditsToWorkspace(workspaceId, purchase.creditsAmount);

      // Update purchase status
      await purchaseRef.update({
        status: 'completed' as PurchaseStatus,
        paymentId,
        paymentUrl,
        completedAt: Timestamp.now(),
      });

      log.info('Purchase completed successfully', {
        purchaseId,
        workspaceId,
        creditsAdded: purchase.creditsAmount,
      });

      // Track purchase event (async, don't block)
      CreditAnalyticsService.trackCreditPurchased({
        workspaceId,
        bundleId: purchase.bundleId,
        creditsAmount: purchase.creditsAmount,
        priceUsd: purchase.priceUsd,
      }).catch((trackError) => {
        log.error('Failed to track credit purchase', { workspaceId, trackError });
      });

      return { success: true };
    } catch (error) {
      log.error('Error completing purchase', { purchaseId, workspaceId, error });
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  /**
   * Mark a purchase as failed
   */
  public static async failPurchase(params: {
    purchaseId: string;
    workspaceId: WorkspaceId;
    paymentId?: string;
  }): Promise<void> {
    const { purchaseId, workspaceId, paymentId } = params;

    try {
      const purchaseRef = this.getPurchasesCollectionRef(workspaceId).doc(purchaseId);

      await purchaseRef.update({
        status: 'failed' as PurchaseStatus,
        ...(paymentId && { paymentId }),
        failedAt: Timestamp.now(),
      });

      log.info('Purchase marked as failed', { purchaseId, workspaceId });
    } catch (error) {
      log.error('Error marking purchase as failed', { purchaseId, workspaceId, error });
    }
  }

  /**
   * Get purchase by ID
   */
  public static async getPurchaseById(
    workspaceId: WorkspaceId,
    purchaseId: string
  ): Promise<CreditPurchaseDTO | null> {
    try {
      const purchaseDoc = await this.getPurchasesCollectionRef(workspaceId).doc(purchaseId).get();

      if (!purchaseDoc.exists) {
        return null;
      }

      return purchaseDoc.data() as CreditPurchaseDTO;
    } catch (error) {
      log.error('Error getting purchase', { purchaseId, workspaceId, error });
      return null;
    }
  }

  /**
   * Get all purchases for a workspace
   */
  public static async getPurchasesByWorkspace(
    workspaceId: WorkspaceId,
    limit: number = 50
  ): Promise<CreditPurchaseDTO[]> {
    try {
      const snapshot = await this.getPurchasesCollectionRef(workspaceId)
        .orderBy('createdAt', 'desc')
        .limit(limit)
        .get();

      return snapshot.docs.map((doc) => doc.data() as CreditPurchaseDTO);
    } catch (error) {
      log.error('Error getting purchases', { workspaceId, error });
      return [];
    }
  }
}
