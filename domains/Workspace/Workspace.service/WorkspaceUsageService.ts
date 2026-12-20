import { firestore } from 'firebase-admin';
import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { Timestamp } from 'firebase-admin/firestore';
import { redisKeys } from '@app/constants/redisKeys';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { getSelfHostedWorkspaceLimits } from '@app/utils/selfHostedLimits';
import { WORKSPACE_LIMITS, LOCAL_WORKSPACE_LIMITS } from '@app/constants/limits';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '../Workspace.types/WorkspaceId';
import { WorkspaceDTO } from '../Workspace.types/WorkspaceDTO';
import { WorkspaceSharedService } from './WorkspaceSharedService';
import { WorkspaceUsage, WorkspaceUsageDTO } from '../Workspace.types/WorkspaceUsage';
import { WorkspaceSubscription } from '../Workspace.types/WorkspaceSubscription';
import { getLTDWorkspaceLimits, isLTDSubscription } from '../Workspace.utils/LTDSubscriptionUtils';
import { resolveWorkspaceUsageLimits } from '../Workspace.utils/resolveWorkspaceUsageLimits';
import { mapWorkspaceUsageDTOToWorkspaceUsage } from '../Workspace.utils/mapWorkspaceUsageDTOToWorkspaceUsage';

initializeFirebaseAdmin();

export class WorkspaceUsageService {
  private static db = firestore();

  private static collection = this.db.collection('workspace_usage');

  private static async clearUsageCache(workspaceId: WorkspaceId) {
    await redis.del(redisKeys.workspace.usage(workspaceId));
  }

  private static getLimitsForWorkspace({ subscription }: Pick<WorkspaceDTO, 'subscription'>) {
    if (!isBillingEnabled()) {
      return getSelfHostedWorkspaceLimits();
    }

    if (process.env.FIRESTORE_EMULATOR_HOST) {
      return LOCAL_WORKSPACE_LIMITS;
    }

    if (isLTDSubscription(subscription)) {
      return getLTDWorkspaceLimits(subscription);
    }

    return subscription.type === 'NO_CC_TRIAL'
      ? WORKSPACE_LIMITS.NO_CC_TRIAL
      : WORKSPACE_LIMITS.PAID_TIER[subscription.tier];
  }

  public static async initializeUsage(workspace: WorkspaceDTO): Promise<WorkspaceUsage> {
    const limits = this.getLimitsForWorkspace(workspace);

    const usage: WorkspaceUsageDTO = {
      workspaceId: workspace.id,
      workspaceSlug: workspace.slug,
      currentUsers: 0,
      currentProjects: 0,
      currentKeywords: 0,
      currentAutomations: {},
      maxProjects: limits.maxProjects,
      maxKeywords: limits.maxKeywords, // per project
      lastUpdated: Timestamp.now(),
      unavailablePlatforms: [...limits.unavailablePlatforms],
      maxAutomationsPerProject: limits.maxAutomationsPerProject,
      maxDefaultWorkspaceUsers: limits.maxDefaultWorkspaceUsers,
    };

    await this.collection.doc(workspace.id).set(usage);
    return mapWorkspaceUsageDTOToWorkspaceUsage(usage);
  }

  public static async getUsage(workspaceId: WorkspaceId): Promise<WorkspaceUsage | null> {
    const dataFn = async () => {
      const doc = await this.collection.doc(workspaceId).get();
      if (!doc.exists) return null;

      const usage = doc.data() as WorkspaceUsageDTO;

      if (!usage.maxAutomationsPerProject) {
        const workspace = await WorkspaceSharedService.getWorkspaceById(workspaceId);
        if (!workspace) return null;

        const limits = this.getLimitsForWorkspace({ subscription: workspace.subscription });

        const updatedUsage: Partial<WorkspaceUsageDTO> = {
          lastUpdated: Timestamp.now(),
          currentAutomations: {},
          maxAutomationsPerProject: limits.maxAutomationsPerProject,
        };

        await this.collection.doc(workspaceId).update(updatedUsage);

        return mapWorkspaceUsageDTOToWorkspaceUsage({ ...usage, ...updatedUsage });
      }

      return mapWorkspaceUsageDTOToWorkspaceUsage(usage);
    };

    const cachedUsage = (await redis.get(
      redisKeys.workspace.usage(workspaceId)
    )) as null | WorkspaceUsage;

    if (cachedUsage && !cachedUsage.maxAutomationsPerProject) {
      await this.clearUsageCache(workspaceId);
    }

    const usage = await wrapRedis(redisKeys.workspace.usage(workspaceId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });

    // Resolve after the cache: stored limits reflect the plan at write time
    return usage ? resolveWorkspaceUsageLimits(usage) : null;
  }

  public static async incrementProjects(workspaceId: WorkspaceId): Promise<boolean> {
    const usage = await this.getUsage(workspaceId);
    if (!usage) return false;

    if (usage.currentProjects >= usage.maxProjects) {
      return false;
    }

    await this.collection.doc(workspaceId).update({
      currentProjects: firestore.FieldValue.increment(1),
      lastUpdated: Timestamp.now(),
    });
    await this.clearUsageCache(workspaceId);

    return true;
  }

  public static async decrementProjects(workspaceId: WorkspaceId): Promise<boolean> {
    const usage = await this.getUsage(workspaceId);
    if (!usage || usage.currentProjects <= 0) return false;

    await this.collection.doc(workspaceId).update({
      currentProjects: firestore.FieldValue.increment(-1),
      lastUpdated: Timestamp.now(),
    });
    await this.clearUsageCache(workspaceId);

    return true;
  }

  public static async incrementAutomations(
    workspaceId: WorkspaceId,
    projectId: ProjectId
  ): Promise<boolean> {
    const usage = await this.getUsage(workspaceId);

    if (!usage) return false;

    const currentCount = usage.currentAutomations?.[projectId] ?? 0;

    if (currentCount >= usage.maxAutomationsPerProject) {
      return false;
    }

    await this.collection.doc(workspaceId).update({
      [`currentAutomations.${projectId}`]: firestore.FieldValue.increment(1),
      lastUpdated: Timestamp.now(),
    });

    await this.clearUsageCache(workspaceId);
    return true;
  }

  public static async decrementAutomations(
    workspaceId: WorkspaceId,
    projectId: ProjectId
  ): Promise<boolean> {
    const usage = await this.getUsage(workspaceId);

    if (!usage) {
      return false;
    }

    const currentCount = usage.currentAutomations?.[projectId] ?? 0;

    if (currentCount <= 0) {
      return false;
    }

    const automationUpdate: Record<string, unknown> = {
      lastUpdated: Timestamp.now(),
    };

    automationUpdate[`currentAutomations.${projectId}`] =
      currentCount <= 1 ? firestore.FieldValue.delete() : firestore.FieldValue.increment(-1);

    await this.collection.doc(workspaceId).update(automationUpdate);

    await this.clearUsageCache(workspaceId);
    return true;
  }

  public static async incrementKeywords(
    workspaceId: WorkspaceId,
    count: number = 1
  ): Promise<boolean> {
    const usage = await this.getUsage(workspaceId);

    if (!usage) return false;

    /**
     * Workspace-wide cap (`maxKeywords` is per project). The per-project limit is
     * enforced by `KeywordService` before it calls this.
     */
    if (usage.currentKeywords + count > usage.maxKeywords * usage.maxProjects) {
      return false;
    }

    await this.collection.doc(workspaceId).update({
      currentKeywords: firestore.FieldValue.increment(count),
      lastUpdated: Timestamp.now(),
    });
    await this.clearUsageCache(workspaceId);

    return true;
  }

  public static async decrementKeywords(
    workspaceId: WorkspaceId,
    count: number = 1
  ): Promise<boolean> {
    const usage = await this.getUsage(workspaceId);
    if (!usage || usage.currentKeywords < count) return false;

    await this.collection.doc(workspaceId).update({
      currentKeywords: firestore.FieldValue.increment(-count),
      lastUpdated: Timestamp.now(),
    });
    await this.clearUsageCache(workspaceId);

    return true;
  }

  public static async incrementUsers(workspaceId: WorkspaceId): Promise<boolean> {
    const usage = await this.getUsage(workspaceId);
    if (!usage) return false;

    if (usage.currentUsers >= usage.maxDefaultWorkspaceUsers) {
      return false;
    }

    await this.collection.doc(workspaceId).update({
      currentUsers: firestore.FieldValue.increment(1),
      lastUpdated: Timestamp.now(),
    });
    await this.clearUsageCache(workspaceId);

    return true;
  }

  public static async decrementUsers(workspaceId: WorkspaceId): Promise<boolean> {
    const usage = await this.getUsage(workspaceId);
    if (!usage || usage.currentUsers <= 1) return false;

    await this.collection.doc(workspaceId).update({
      currentUsers: firestore.FieldValue.increment(-1),
      lastUpdated: Timestamp.now(),
    });
    await this.clearUsageCache(workspaceId);

    return true;
  }

  public static async updateLimits({
    workspaceId,
    subscription,
  }: {
    workspaceId: WorkspaceId;
    subscription: WorkspaceSubscription;
  }): Promise<void> {
    const limits = this.getLimitsForWorkspace({ subscription });

    await this.collection.doc(workspaceId).update({
      maxProjects: limits.maxProjects,
      maxKeywords: limits.maxKeywords,
      maxDefaultWorkspaceUsers: limits.maxDefaultWorkspaceUsers,
      maxAutomationsPerProject: limits.maxAutomationsPerProject,
      unavailablePlatforms: [...limits.unavailablePlatforms],
      lastUpdated: Timestamp.now(),
    });
    await this.clearUsageCache(workspaceId);
  }

  public static async deleteUsage(workspaceId: WorkspaceId): Promise<void> {
    await this.collection.doc(workspaceId).delete();
    await this.clearUsageCache(workspaceId);
  }
}
