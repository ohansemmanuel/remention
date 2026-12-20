import { firestore } from 'firebase-admin';
import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { Timestamp } from 'firebase-admin/firestore';
import { redisKeys } from '@app/constants/redisKeys';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { WORKSPACE_LIMITS } from '@app/constants/limits';
import { createDocIfMissing } from '@app/utils/createDocIfMissing';
import { getSelfHostedWorkspaceLimits } from '@app/utils/selfHostedLimits';

import { UserId } from '../User.types/UserId';
import { UserUsage, UserUsageDTO } from '../User.types/UserUsage';
import { mapUserUsageDTOToUserUsage } from '../User.utils/mapUserUsageDTOToUserUsage';

initializeFirebaseAdmin();

export class UserUsageService {
  private static db = firestore();

  private static collection = this.db.collection('user_usage');

  private static async clearUsageCache(userId: UserId) {
    await redis.del(redisKeys.user.usage(userId));
  }

  /**
   * Creates the user's usage document if it doesn't exist yet. Never overwrites an
   * existing one (its limits may have been raised). Resolves with true when created.
   */
  public static async initializeUsage(userId: UserId): Promise<boolean> {
    const localMaxWorkspaces = WORKSPACE_LIMITS.PAID_TIER.max.maxWorkspaces;
    const usage: UserUsageDTO = {
      userId,
      currentWorkspaces: 0,
      /**
       * NB: All new users start with the free trial limits in Production
       */
      maxWorkspaces: process.env.FIRESTORE_EMULATOR_HOST
        ? localMaxWorkspaces
        : WORKSPACE_LIMITS.NO_CC_TRIAL.maxWorkspaces,
      lastUpdated: Timestamp.now(),
    };

    return createDocIfMissing(this.collection.doc(userId), usage);
  }

  public static async getUsage(userId: UserId): Promise<UserUsage | null> {
    const dataFn = async () => {
      const doc = await this.collection.doc(userId).get();
      return doc.exists ? mapUserUsageDTOToUserUsage(doc.data() as UserUsageDTO) : null;
    };

    const usage = await wrapRedis(redisKeys.user.usage(userId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });

    // Self-hosted mode: ignore the stored (plan-based) workspace limit
    if (usage && !isBillingEnabled()) {
      return { ...usage, maxWorkspaces: getSelfHostedWorkspaceLimits().maxWorkspaces };
    }

    return usage;
  }

  public static async incrementWorkspaces(userId: UserId): Promise<boolean> {
    const usage = await this.getUsage(userId);
    if (!usage) return false;

    if (usage.currentWorkspaces >= usage.maxWorkspaces) {
      return false;
    }

    await this.collection.doc(userId).update({
      currentWorkspaces: firestore.FieldValue.increment(1),
      lastUpdated: Date.now(),
    });
    await this.clearUsageCache(userId);

    return true;
  }

  public static async decrementWorkspaces(userId: UserId): Promise<boolean> {
    const usage = await this.getUsage(userId);
    if (!usage || usage.currentWorkspaces <= 0) return false;

    await this.collection.doc(userId).update({
      currentWorkspaces: firestore.FieldValue.increment(-1),
      lastUpdated: Date.now(),
    });
    await this.clearUsageCache(userId);

    return true;
  }

  public static async updateLimits({
    userId,
    maxWorkspaces,
  }: {
    userId: UserId;
    maxWorkspaces: number;
  }): Promise<void> {
    await this.collection.doc(userId).update({
      maxWorkspaces,
      lastUpdated: Date.now(),
    });
    await this.clearUsageCache(userId);
  }
}
