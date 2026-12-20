import { firestore } from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';

import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { UserId } from '@app/domains/User/User.types/UserId';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { SupportedMessagingIntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';

import { NotificationSettingId } from '../Notification.types/NotificationSettingId';
import { NotificationSetting } from '../Notification.types/NotificationSetting';
import { NotificationSettingDTO } from '../Notification.types/NotificationSettingDTO';

initializeFirebaseAdmin();

type CreateNotificationSettingParams = {
  workspaceId: WorkspaceId;
  projectId: ProjectId;
  createdBy: UserId;
  platform: SupportedMessagingIntegrationProvider;
  platformUserId: string;
  keywordId: KeywordId | 'all';
  relevance: ('high' | 'medium' | 'low')[];
};

type UpdateNotificationSettingParams = {
  keywordId?: KeywordId | 'all';
  relevance?: ('high' | 'medium' | 'low')[];
  enabled?: boolean;
  platformUserId?: string;
};

export class NotificationSettingsService {
  private static db = firestore();
  private static collection = this.db.collection('notification_settings');

  private static async clearCache(projectId: ProjectId): Promise<void> {
    await redis.del(redisKeys.notificationSettings.byProjectId(projectId));
  }

  private static mapDTOToSetting(dto: NotificationSettingDTO): NotificationSetting {
    return {
      ...dto,
      createdAt: dto.createdAt.toMillis(),
      updatedAt: dto.updatedAt.toMillis(),
    };
  }

  public static async getByProjectId(projectId: ProjectId): Promise<NotificationSetting[]> {
    const dataFn = async () => {
      const snapshot = await this.collection
        .where('projectId', '==', projectId)
        .orderBy('createdAt', 'desc')
        .get();

      return snapshot.docs.map((doc) => this.mapDTOToSetting(doc.data() as NotificationSettingDTO));
    };

    return wrapRedis(redisKeys.notificationSettings.byProjectId(projectId), dataFn, {
      expireIn: 60 * 30, // 30 minutes
      skipCacheIfEmpty: true,
    });
  }

  public static async getByProjectIdAndKeywordId(
    projectId: ProjectId,
    keywordId: KeywordId
  ): Promise<NotificationSetting[]> {
    const allSettings = await this.getByProjectId(projectId);

    return allSettings.filter(
      (setting) =>
        setting.enabled && (setting.keywordId === keywordId || setting.keywordId === 'all')
    );
  }

  public static async create(
    params: CreateNotificationSettingParams
  ): Promise<{ type: 'success'; data: NotificationSetting }> {
    const now = Timestamp.now();
    const docRef = this.collection.doc();

    const dto: NotificationSettingDTO = {
      id: docRef.id as NotificationSettingId,
      workspaceId: params.workspaceId,
      projectId: params.projectId,
      createdBy: params.createdBy,
      platform: params.platform,
      platformUserId: params.platformUserId,
      keywordId: params.keywordId,
      relevance: params.relevance,
      enabled: true,
      createdAt: now,
      updatedAt: now,
    };

    await docRef.set(dto);
    await this.clearCache(params.projectId);

    return {
      type: 'success',
      data: this.mapDTOToSetting(dto),
    };
  }

  public static async update(
    settingId: NotificationSettingId,
    data: UpdateNotificationSettingParams
  ): Promise<{ type: 'success'; data: NotificationSetting } | { type: 'not_found' }> {
    const docRef = this.collection.doc(settingId);
    const doc = await docRef.get();

    if (!doc.exists) {
      return { type: 'not_found' };
    }

    const updateData: Record<string, unknown> = {
      updatedAt: Timestamp.now(),
    };

    if (data.keywordId !== undefined) updateData.keywordId = data.keywordId;
    if (data.relevance !== undefined) updateData.relevance = data.relevance;
    if (data.enabled !== undefined) updateData.enabled = data.enabled;
    if (data.platformUserId !== undefined) updateData.platformUserId = data.platformUserId;

    await docRef.update(updateData);

    const updated = await docRef.get();
    const dto = updated.data() as NotificationSettingDTO;

    await this.clearCache(dto.projectId);

    return {
      type: 'success',
      data: this.mapDTOToSetting(dto),
    };
  }

  public static async delete(
    settingId: NotificationSettingId,
    projectId: ProjectId
  ): Promise<{ type: 'success' } | { type: 'not_found' }> {
    const docRef = this.collection.doc(settingId);
    const doc = await docRef.get();

    if (!doc.exists) {
      return { type: 'not_found' };
    }

    await docRef.delete();
    await this.clearCache(projectId);

    return { type: 'success' };
  }
}
