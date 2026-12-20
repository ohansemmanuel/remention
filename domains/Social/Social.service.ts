import { redis } from '@app/utils/redis';
import { firestore } from 'firebase-admin';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';

import { SocialToken } from './Social.types/SocialToken';
import { isTokenOfProject } from '../Integration/Integration.utils/isTokenOfProject';
import { ProjectId } from '../Project/Project.types/ProjectId';
import { WorkspaceId } from '../Workspace/Workspace.types/WorkspaceId';
import {
  ConnectedProvider,
  SupportedDirectPostingSocialIntegration,
} from './Social.types/SocialProvider';

initializeFirebaseAdmin();

type GetSingleTokenDocParams = {
  projectId: ProjectId;
  platformUserId: string;
  workspaceId: WorkspaceId;
  platform: SupportedDirectPostingSocialIntegration;
};

export class SocialTokenService {
  private static db = firestore();
  private static collection = this.db.collection('social_tokens');

  private static async clearTokenCache(
    projectId: ProjectId,
    platform: SupportedDirectPostingSocialIntegration,
    platformUserId: string
  ) {
    await redis.del(redisKeys.social.token(projectId, platform, platformUserId));
  }

  private static async clearProjectProvidersCache(projectId: ProjectId) {
    await redis.del(redisKeys.social.projectConnectedProviders(projectId));
  }

  private static getSingleTokenDoc({
    workspaceId,
    projectId,
    platformUserId,
    platform,
  }: GetSingleTokenDocParams) {
    return this.collection
      .where('workspaceId', '==', workspaceId)
      .where('projectId', '==', projectId)
      .where('platformUserId', '==', platformUserId)
      .where('platform', '==', platform)
      .limit(1);
  }

  static async getToken<T extends SocialToken>({
    platform,
    workspaceId,
    projectId,
    platformUserId,
  }: GetSingleTokenDocParams): Promise<T | null> {
    const dataFn = async () => {
      const doc = await this.getSingleTokenDoc({
        platform,
        workspaceId,
        projectId,
        platformUserId,
      }).get();

      if (doc.empty) return null;

      return doc.docs[0].data() as T;
    };

    const token = await wrapRedis(
      redisKeys.social.token(projectId, platform, platformUserId),
      dataFn,
      {
        expireIn: 60 * 60 * 24, // 24 hours
      }
    );

    // Never hand out a cached token of another project or workspace: read Firestore instead
    if (token && !isTokenOfProject(token, { projectId, workspaceId })) {
      return dataFn();
    }

    return token;
  }

  static async saveToken<T extends SocialToken>(
    token: Omit<T, 'createdAt' | 'updatedAt'>
  ): Promise<void> {
    const now = Date.now();

    // Check if this platform account is already connected in this workspace
    const existingTokenQuery = await this.getSingleTokenDoc({
      platform: token.platform,
      projectId: token.projectId,
      workspaceId: token.workspaceId,
      platformUserId: token.platformUserId,
    }).get();

    if (!existingTokenQuery.empty) {
      // Update existing token
      const existingTokenDocument = existingTokenQuery.docs[0];
      await existingTokenDocument.ref.update({
        ...token,
        updatedAt: now,
      });
    } else {
      // Create new token
      await this.collection.add({
        ...token,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Clear caches
    await Promise.all([
      this.clearTokenCache(token.projectId, token.platform, token.platformUserId),
      this.clearProjectProvidersCache(token.projectId),
    ]);
  }

  static async deleteToken({
    platform,
    workspaceId,
    projectId,
    platformUserId,
  }: GetSingleTokenDocParams): Promise<void> {
    const doc = await this.getSingleTokenDoc({
      platform,
      workspaceId,
      projectId,
      platformUserId,
    }).get();

    if (!doc.empty) {
      await doc.docs[0].ref.delete();

      // Clear caches
      await Promise.all([
        this.clearTokenCache(projectId, platform, platformUserId),
        this.clearProjectProvidersCache(projectId),
      ]);
    }
  }

  static async updateToken({
    platform,
    workspaceId,
    projectId,
    platformUserId,
    newToken,
  }: GetSingleTokenDocParams & {
    newToken: Partial<Omit<SocialToken, 'updatedAt' | 'createdAt'>>;
  }): Promise<void> {
    const doc = await this.getSingleTokenDoc({
      platform,
      workspaceId,
      projectId,
      platformUserId,
    }).get();

    if (!doc.empty) {
      await doc.docs[0].ref.update({
        ...newToken,
        updatedAt: Date.now(),
      });

      // Clear caches
      await Promise.all([
        this.clearTokenCache(projectId, platform, platformUserId),
        this.clearProjectProvidersCache(projectId),
      ]);
    }
  }

  static async getProjectConnectedProviders(projectId: ProjectId): Promise<ConnectedProvider[]> {
    const dataFn = async () => {
      const snapshot = await this.collection.where('projectId', '==', projectId).get();

      const connectedPlatforms = snapshot.docs.map((doc) => {
        const data = doc.data() as SocialToken;

        return {
          platform: data.platform,
          platformUserId: data.platformUserId,
          platformUserName: data.platformUserName,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });

      return connectedPlatforms;
    };

    return wrapRedis(redisKeys.social.projectConnectedProviders(projectId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  static async getAllWorkspaceTokens(workspaceId: string): Promise<SocialToken[]> {
    const snapshot = await this.collection.where('workspaceId', '==', workspaceId).get();
    return snapshot.docs.map((doc) => doc.data() as SocialToken);
  }
}
