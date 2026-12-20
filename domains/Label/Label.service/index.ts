import { firestore } from 'firebase-admin';
import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { Label } from '../Label.types/Label';

initializeFirebaseAdmin();

export class LabelService {
  private static db = firestore();
  private static collection = LabelService.db.collection('labels');

  // Cache invalidation helpers
  private static async clearLabelCache(labelId: string): Promise<void> {
    await redis.del(redisKeys.label.byId(labelId));
  }

  private static async clearProjectLabelsCache(projectId: string): Promise<void> {
    await redis.del(redisKeys.label.byProjectId(projectId));
  }

  private static async clearWorkspaceLabelsCache(workspaceId: WorkspaceId): Promise<void> {
    await redis.del(redisKeys.label.byWorkspaceId(workspaceId));
  }

  static async getLabelsByProjectId(projectId: string): Promise<Label[]> {
    return wrapRedis(
      redisKeys.label.byProjectId(projectId),
      async () => {
        const snapshot = await this.collection.where('projectId', '==', projectId).get();
        return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Label));
      },
      {
        expireIn: 24 * 60 * 60, // 24 hours
        skipCacheIfEmpty: true, // Don't cache empty arrays
      }
    );
  }

  static async getLabelsByWorkspaceId(workspaceId: WorkspaceId): Promise<Label[]> {
    return wrapRedis(
      redisKeys.label.byWorkspaceId(workspaceId),
      async () => {
        const snapshot = await this.collection.where('workspaceId', '==', workspaceId).get();
        return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Label));
      },
      {
        expireIn: 24 * 60 * 60, // 24 hours
        skipCacheIfEmpty: true, // Don't cache empty arrays
      }
    );
  }

  static async getLabelById(labelId: string): Promise<Label | null> {
    return wrapRedis(
      redisKeys.label.byId(labelId),
      async () => {
        const doc = await this.collection.doc(labelId).get();
        if (!doc.exists) return null;
        return { id: doc.id, ...doc.data() } as Label;
      },
      {
        expireIn: 24 * 60 * 60, // 24 hours
      }
    );
  }

  static async createLabel(params: {
    value: string;
    description?: string;
    projectId: string;
    workspaceId: WorkspaceId;
    createdBy: string;
    color?: string;
  }): Promise<{ type: string; message?: string; data?: Label }> {
    // Prevent duplicate label values (case-insensitive) within the project
    const existing = await this.collection
      .where('projectId', '==', params.projectId)
      .where('value', '==', params.value)
      .get();

    if (!existing.empty) {
      return {
        type: 'duplicate',
        message: 'A label with this name already exists in this project.',
      };
    }

    const now = firestore.Timestamp.now();
    const docRef = await this.collection.add({
      value: params.value,
      description: params.description || '',
      projectId: params.projectId,
      workspaceId: params.workspaceId,
      color: params.color || '',
      createdBy: params.createdBy,
      createdAt: now,
    });

    const label: Label = { id: docRef.id, ...params, createdAt: now };

    // Clear related caches
    await Promise.all([
      this.clearProjectLabelsCache(params.projectId),
      this.clearWorkspaceLabelsCache(params.workspaceId),
    ]);

    return { type: 'success', data: label };
  }

  static async updateLabel(
    labelId: string,
    updates: { value?: string; description?: string; color?: string },
    projectId: string
  ): Promise<{ type: string; message?: string }> {
    // Ensure label belongs to project
    const label = await this.getLabelById(labelId);
    if (!label || label.projectId !== projectId) {
      return { type: 'not_found', message: 'Label not found in this project.' };
    }
    // If updating value, check for duplicates
    if (updates.value && updates.value !== label.value) {
      const existing = await this.collection
        .where('projectId', '==', projectId)
        .where('value', '==', updates.value)
        .get();
      if (!existing.empty) {
        return {
          type: 'duplicate',
          message: 'A label with this name already exists in this project.',
        };
      }
    }
    await this.collection.doc(labelId).update(updates);

    // Clear related caches
    await Promise.all([
      this.clearLabelCache(labelId),
      this.clearProjectLabelsCache(projectId),
      this.clearWorkspaceLabelsCache(label.workspaceId),
    ]);

    return { type: 'success' };
  }

  static async deleteLabel(
    labelId: string,
    projectId: string
  ): Promise<{ type: string; message?: string }> {
    const label = await this.getLabelById(labelId);
    if (!label || label.projectId !== projectId) {
      return { type: 'not_found', message: 'Label not found in this project.' };
    }
    await this.collection.doc(labelId).delete();

    // Clear related caches
    await Promise.all([
      this.clearLabelCache(labelId),
      this.clearProjectLabelsCache(projectId),
      this.clearWorkspaceLabelsCache(label.workspaceId),
    ]);

    return { type: 'success' };
  }
}
