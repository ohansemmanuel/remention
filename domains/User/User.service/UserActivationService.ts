import { firestore } from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';

import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { assertNever } from '@app/utils/assertNever';
import { createDocIfMissing } from '@app/utils/createDocIfMissing';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';

import { UserId } from '../User.types/UserId';
import { UserActivation, UserActivationDTO } from '../User.types/UserActivation';
import { mapUserActivationDTOToUserActivation } from '../User.utils/mapUserActivationDTOToUserActivation';

initializeFirebaseAdmin();

export class UserActivationService {
  private static db = firestore();
  private static collection = this.db.collection('user_activation');

  private static async clearActivationCache(userId: UserId) {
    await redis.del(redisKeys.user.activation(userId));
  }

  /**
   * Creates the user's activation document if it doesn't exist yet. Never overwrites
   * an existing one (it holds the activation flags). Resolves with true when created.
   */
  public static async initializeActivation(userId: UserId): Promise<boolean> {
    const activation: UserActivationDTO = {
      userId,
      hasFirstLogin: false,
      hasFirstReplyPost: false,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      hasFirstProjectCreation: false,
      hasFirstMentionReplyGeneration: false,
    };

    return createDocIfMissing(this.collection.doc(userId), activation);
  }

  public static async getActivation(userId: UserId): Promise<UserActivation | null> {
    const dataFn = async () => {
      const doc = await this.collection.doc(userId).get();
      return doc.exists
        ? mapUserActivationDTOToUserActivation(doc.data() as UserActivationDTO)
        : null;
    };

    return await wrapRedis(redisKeys.user.activation(userId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  public static async trackLogin(
    userId: UserId,
    context: {
      userAgent: string;
      loginMethod: 'email_password' | 'google' | 'apple';

      totalProjects?: number;
      totalWorkspaces?: number;
    }
  ) {
    const activation = await this.getActivation(userId);

    if (!activation) {
      await this.initializeActivation(userId);
    }

    const now = Timestamp.now();

    const trackFn = async () =>
      sendServerProductAnalytics.trackActivation({
        userId,
        event: 'Logged In',
        timestamp: now.toDate(),
        properties: {
          userAgent: context.userAgent,
          loginMethod: context.loginMethod,
          totalProjects: context.totalProjects,
          totalWorkspaces: context.totalWorkspaces,
        },
      });

    // If already logged in before, dont update activation record
    if (activation?.hasFirstLogin) {
      await trackFn();
      return;
    }

    await this.collection.doc(userId).update({
      hasFirstLogin: true,
      firstLoginAt: now,
      updatedAt: now,
    });

    await this.clearActivationCache(userId);

    await trackFn();
  }

  public static async trackProjectCreation(
    userId: UserId,
    context?: {
      projectUrl: string;
      projectName: string;
      keywordsCount: number;
      workspaceId: WorkspaceId;

      workspaceName?: string;
      projectDescription?: string;
    }
  ) {
    const activation = await this.getActivation(userId);

    // If activation record doesn't exist, create it
    if (!activation) {
      await this.initializeActivation(userId);
    }

    const now = Timestamp.now();

    const trackFn = async () =>
      sendServerProductAnalytics.trackActivation({
        userId,
        event: 'Project Created',
        timestamp: now.toDate(),
        properties: {
          projectName: context?.projectName,
          projectUrl: context?.projectUrl,
          workspaceId: context?.workspaceId,
          workspaceName: context?.workspaceName,
          keywordsCount: context?.keywordsCount,
          projectDescription: context?.projectDescription,
        },
      });

    // If already created project before, dont update activation record
    if (activation?.hasFirstProjectCreation) {
      await trackFn();
      return;
    }

    await this.collection.doc(userId).update({
      hasFirstProjectCreation: true,
      firstProjectCreationAt: now,
      updatedAt: now,
    });

    await this.clearActivationCache(userId);
    await trackFn();
  }

  public static async trackMentionReplyGeneration(
    userId: UserId,
    context: {
      toneUsed: string;
      platform: string;
      projectId: ProjectId;
      projectName: string;
    }
  ) {
    const activation = await this.getActivation(userId);

    if (!activation) {
      await this.initializeActivation(userId);
    }

    const now = Timestamp.now();

    const trackFn = async () =>
      sendServerProductAnalytics.trackActivation({
        userId,
        event: 'Mention Reply Generated',
        timestamp: now.toDate(),
        properties: {
          platform: context?.platform,
          toneUsed: context?.toneUsed,
          projectId: context?.projectId,
          projectName: context?.projectName,
        },
      });

    // If already generated mention reply before, dont update activation record
    if (activation?.hasFirstMentionReplyGeneration) {
      await trackFn();
      return;
    }

    await this.collection.doc(userId).update({
      hasFirstMentionReplyGeneration: true,
      firstMentionReplyGenerationAt: now,
      updatedAt: now,
    });

    await this.clearActivationCache(userId);
    await trackFn();
  }

  public static async trackReplyPost(
    userId: UserId,
    context: {
      projectId: ProjectId;
      workspaceId: WorkspaceId;
      platformUserId: string;
      contentLength: number;
      type: 'one_click' | 'manual_copy';
      platform: 'x' | 'reddit' | 'facebook' | 'bsky';
    }
  ) {
    const activation = await this.getActivation(userId);

    if (!activation) {
      await this.initializeActivation(userId);
    }

    const trackFn = async () => {
      switch (context.type) {
        case 'one_click': {
          sendServerProductAnalytics.trackOneClickPost({
            userId,
            projectId: context.projectId,
            workspaceId: context.workspaceId,
            properties: {
              platform: context.platform,
              contentLength: context.contentLength,
              platformUserId: context.platformUserId,
            },
          });
          break;
        }

        case 'manual_copy': {
          sendServerProductAnalytics.trackManualReplyCopy({
            userId,
            projectId: context.projectId,
            workspaceId: context.workspaceId,
            properties: {
              platform: context.platform,
              contentLength: context.contentLength,
              platformUserId: context.platformUserId,
            },
          });
          break;
        }

        default:
          return assertNever(context.type);
      }
    };

    if (activation?.hasFirstReplyPost) {
      await trackFn();
      return;
    }

    const now = Timestamp.now();
    await this.collection.doc(userId).update({
      hasFirstReplyPost: true,
      firstReplyPostAt: now,
      updatedAt: now,
    });

    await this.clearActivationCache(userId);
    await trackFn();
  }
}
