import { redis } from '@app/utils/redis';
import { firestore } from 'firebase-admin';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';

import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { isTokenOfProject } from '../Integration.utils/isTokenOfProject';
import { IntegrationToken } from '../Integration.types/IntegrationToken';
import { ConnectedIntegration } from '../Integration.types/ConnectedIntegration';
import { SupportedMessagingIntegrationProvider } from '../Integration.types/IntegrationProvider';

type GetSingleTokenDocParams = {
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  platformUserId: string;
  platform: SupportedMessagingIntegrationProvider;
};

initializeFirebaseAdmin();

export class IntegrationTokenService {
  private static db = firestore();
  private static collection = this.db.collection('integration_tokens');

  private static async clearTokenCache(
    projectId: ProjectId,
    platform: SupportedMessagingIntegrationProvider,
    platformUserId: string
  ) {
    await redis.del(redisKeys.integration.token(projectId, platform, platformUserId));
  }

  private static async clearProjectConnectedIntegrationsCache(projectId: ProjectId) {
    await redis.del(redisKeys.integration.getConnectedIntegrations(projectId));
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

  static async getToken<T extends IntegrationToken>({
    workspaceId,
    platform,
    projectId,
    platformUserId,
  }: GetSingleTokenDocParams): Promise<T | null> {
    const dataFn = async () => {
      const doc = await this.getSingleTokenDoc({
        workspaceId,
        platform,
        projectId,
        platformUserId,
      }).get();

      if (doc.empty) return null;

      return doc.docs[0].data() as T;
    };

    const token = await wrapRedis(
      redisKeys.integration.token(projectId, platform, platformUserId),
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

  static async saveToken(token: Omit<IntegrationToken, 'createdAt' | 'updatedAt'>): Promise<void> {
    const now = Date.now();

    // Check if this platform account is already connected to this project
    const existingTokenQuery = await this.getSingleTokenDoc({
      workspaceId: token.workspaceId,
      platform: token.platform,
      projectId: token.projectId,
      platformUserId: token.platformUserId,
    }).get();

    if (!existingTokenQuery.empty) {
      // Update existing token (e.g. a refreshed access token or a reconnected Slack channel)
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
      this.clearProjectConnectedIntegrationsCache(token.projectId),
    ]);
  }

  static async deleteToken({
    workspaceId,
    platform,
    projectId,
    platformUserId,
  }: GetSingleTokenDocParams): Promise<void> {
    const doc = await this.getSingleTokenDoc({
      workspaceId,
      platform,
      projectId,
      platformUserId,
    }).get();

    if (!doc.empty) {
      await doc.docs[0].ref.delete();

      // Clear caches
      await Promise.all([
        this.clearTokenCache(projectId, platform, platformUserId),
        this.clearProjectConnectedIntegrationsCache(projectId),
      ]);
    }
  }

  static async updateToken({
    workspaceId,
    platform,
    projectId,
    platformUserId,
    newToken,
  }: GetSingleTokenDocParams & {
    newToken: Partial<Omit<IntegrationToken, 'updatedAt' | 'createdAt'>>;
  }): Promise<void> {
    const doc = await this.getSingleTokenDoc({
      workspaceId,
      platform,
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
        this.clearProjectConnectedIntegrationsCache(projectId),
      ]);
    }
  }

  static async getProjectConnectedIntegrations(
    projectId: ProjectId
  ): Promise<ConnectedIntegration[]> {
    const dataFn = async () => {
      const snapshot = await this.collection.where('projectId', '==', projectId).get();

      const connectedIntegrations = snapshot.docs.map((doc) => {
        const data = doc.data() as IntegrationToken;

        return {
          platform: data.platform,
          platformUserId: data.platformUserId,
          platformUserName: data.platformUserName,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });

      return connectedIntegrations;
    };

    return wrapRedis(redisKeys.integration.getConnectedIntegrations(projectId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  static async getAllWorkspaceTokens(workspaceId: string): Promise<IntegrationToken[]> {
    const snapshot = await this.collection.where('workspaceId', '==', workspaceId).get();
    return snapshot.docs.map((doc) => doc.data() as IntegrationToken);
  }
}
