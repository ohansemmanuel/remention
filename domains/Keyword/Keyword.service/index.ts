import { Logger } from 'tslog';
import { firestore } from 'firebase-admin';

import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { queueMentionFetchAndProcessing } from '@app/utils/queueMentionFetchAndProcessing';
import { WorkspaceUsageService } from '@app/domains/Workspace/Workspace.service/WorkspaceUsageService';
import { AutomationTriggerMappingService } from '@app/domains/Automations/Automation.service/AutomationTriggerMappingService';

import { KeywordId } from '../Keyword.types/KeywordId';
import { KeywordDTO } from '../Keyword.types/KeywordDTO';
import { createKeywordId } from '../Keyword.utils/createKeywordId';
import { mapKeywordDTOToKeyword } from '../Keyword.utils/mapKeywordDTOToKeyword';
import { KeywordProcessingStatusDTO } from '../Keyword.types/KeywordProcessingStatus';

initializeFirebaseAdmin();

const log = new Logger({ name: 'keyword-service' });

type CreateKeywordParams = {
  value: string;
  createdBy: UserId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;

  query?: string | null;
  ratingFocus?: string | null;
};

type CreateKeywordOptions = {
  /**
   * The keyword replaces one that was just deleted (replace-and-reprocess), so the
   * project's keyword count doesn't grow. Skips the per-project limit, so a project
   * already above a lowered limit doesn't lose the keyword being replaced.
   */
  isReplacement?: boolean;
};

type UpdateKeywordParams = {
  id: KeywordId;
} & Partial<
  Omit<KeywordDTO, 'id' | 'createdBy' | 'projectId' | 'workspaceId' | 'createdAt' | 'updatedAt'>
>;

export class KeywordService {
  private static db = firestore();
  private static collection = this.db.collection('keywords');
  private static processingStatusCollection = this.db.collection('keyword_processing_status');

  private static async clearProjectKeywordsCache(projectId: ProjectId) {
    await redis.del(redisKeys.project.keywords(projectId));
  }

  private static async clearWorkspaceKeywordsCache(workspaceId: WorkspaceId) {
    await redis.del(redisKeys.workspace.keywords(workspaceId));
  }

  private static async clearProjectKeywordsCountCache(projectId: ProjectId) {
    await redis.del(redisKeys.project.keywordsCount(projectId));
  }

  /**
   * Removes the automation trigger mappings of deleted keywords, so automations stop
   * listening to them. Idempotent. Failures are logged, not thrown: the keywords are
   * already deleted and leftover mappings never match a new mention.
   */
  private static async deleteKeywordTriggerMappings(
    params: { keywordId: KeywordId; projectId: ProjectId } | { projectId: ProjectId }
  ) {
    try {
      if ('keywordId' in params) {
        await AutomationTriggerMappingService.deleteMappingsByTriggerId(
          params.keywordId,
          params.projectId
        );
      } else {
        await AutomationTriggerMappingService.deleteMappingsByProjectId(params.projectId);
      }
    } catch (error) {
      log.error('Failed to delete automation trigger mappings of deleted keywords', {
        error,
        params,
      });
    }
  }

  public static async getKeyword(keywordId: KeywordId) {
    const dataFn = async () => {
      const docRef = this.collection.doc(keywordId);
      const doc = await docRef.get();

      if (!doc.exists) {
        return { type: 'not_found' } as const;
      }

      return { type: 'success', data: mapKeywordDTOToKeyword(doc.data() as KeywordDTO) } as const;
    };

    return wrapRedis(redisKeys.keyword.byId(keywordId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  /**
   * Whether `count` more keywords fit in the project's keyword limit
   * (`maxKeywords` is per project). The workspace-wide total is checked
   * separately by `WorkspaceUsageService.incrementKeywords`.
   */
  private static async hasRoomInProject({
    projectId,
    workspaceId,
    count,
  }: {
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    count: number;
  }) {
    const [usage, currentCount] = await Promise.all([
      WorkspaceUsageService.getUsage(workspaceId),
      this.getProjectKeywordsCount(projectId),
    ]);

    if (!usage) {
      return false;
    }

    const hasRoom = currentCount + count <= usage.maxKeywords;

    if (!hasRoom) {
      log.info('Project keyword limit reached', {
        projectId,
        currentCount,
        requested: count,
        maxKeywords: usage.maxKeywords,
      });
    }

    return hasRoom;
  }

  public static async createKeyword(
    { value, query, createdBy, projectId, workspaceId, ratingFocus }: CreateKeywordParams,
    { isReplacement = false }: CreateKeywordOptions = {}
  ) {
    if (!isReplacement && !(await this.hasRoomInProject({ projectId, workspaceId, count: 1 }))) {
      return { type: 'workspace_keyword_limit_reached' } as const;
    }

    const canCreateKeyword = await WorkspaceUsageService.incrementKeywords(workspaceId);

    if (!canCreateKeyword) {
      return { type: 'workspace_keyword_limit_reached' } as const;
    }

    try {
      const dto: KeywordDTO = {
        id: createKeywordId(),
        value: value.toLowerCase().trim(),
        createdBy,
        projectId,
        workspaceId,
        status: 'active',
        query: query ?? null,
        ratingFocus: ratingFocus ?? null,
        createdAt: firestore.Timestamp.now(),
        updatedAt: firestore.Timestamp.now(),
      };

      await this.collection.doc(dto.id).set(dto);
      await Promise.all([
        this.clearProjectKeywordsCache(projectId),
        this.clearWorkspaceKeywordsCache(workspaceId),
        this.clearProjectKeywordsCountCache(projectId),
      ]);

      return { type: 'success', data: dto } as const;
    } catch (error) {
      await WorkspaceUsageService.decrementKeywords(workspaceId);
      throw error;
    }
  }

  public static async createMultipleKeywords(keywords: CreateKeywordParams[]) {
    if (keywords.length === 0) {
      return { type: 'success', data: [] } as const;
    }

    const { workspaceId } = keywords[0];

    const countsByProject = keywords.reduce(
      (counts, keyword) => counts.set(keyword.projectId, (counts.get(keyword.projectId) ?? 0) + 1),
      new Map<ProjectId, number>()
    );

    const projectsWithRoom = await Promise.all(
      Array.from(countsByProject.entries()).map(([projectId, count]) =>
        this.hasRoomInProject({ projectId, workspaceId, count })
      )
    );

    if (projectsWithRoom.some((hasRoom) => !hasRoom)) {
      return { type: 'workspace_keyword_limit_reached' } as const;
    }

    const canCreateKeywords = await WorkspaceUsageService.incrementKeywords(
      workspaceId,
      keywords.length
    );

    if (!canCreateKeywords) {
      return { type: 'workspace_keyword_limit_reached' } as const;
    }

    const batch = this.db.batch();
    const dtos: KeywordDTO[] = [];

    try {
      keywords.forEach((keyword) => {
        const dto: KeywordDTO = {
          id: createKeywordId(),
          status: 'active',
          ratingFocus: keyword.ratingFocus ?? null,
          query: keyword.query ?? null,
          createdBy: keyword.createdBy,
          projectId: keyword.projectId,
          workspaceId: keyword.workspaceId,
          value: keyword.value.toLowerCase().trim(),
          createdAt: firestore.Timestamp.now(),
          updatedAt: firestore.Timestamp.now(),
        };

        const docRef = this.collection.doc(dto.id);
        batch.set(docRef, dto);
        dtos.push(dto);
      });

      await batch.commit();

      await queueMentionFetchAndProcessing({
        keywordIds: dtos.map((dto) => dto.id),
        workspaceId,
        projectId: dtos[0].projectId,
      });

      if (dtos.length > 0) {
        await Promise.all([
          this.clearProjectKeywordsCache(dtos[0].projectId),
          this.clearWorkspaceKeywordsCache(dtos[0].workspaceId),
          this.clearProjectKeywordsCountCache(dtos[0].projectId),
        ]);
      }

      return { type: 'success', data: dtos } as const;
    } catch (error) {
      await WorkspaceUsageService.decrementKeywords(workspaceId, keywords.length);
      throw error;
    }
  }

  /**
   * Update a keyword
   * @param id - The ID of the keyword to update
   * @param updateFields - The fields to update
   * @returns The updated keyword
   * Instead of the classic update, we delete the existing keyword and create a new one. This is to ensure smoother keyword background processing
   */
  public static async updateKeyword({ id, ...updateFields }: UpdateKeywordParams) {
    const docRef = this.collection.doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return { type: 'not_found' } as const;
    }

    const updateData = {
      ...updateFields,
      updatedAt: firestore.Timestamp.now(),
    };

    await docRef.update(updateData);

    const updatedDoc = await docRef.get();
    const keyword = mapKeywordDTOToKeyword(updatedDoc.data() as KeywordDTO);

    // Clear caches
    await Promise.all([
      redis.del(redisKeys.keyword.byId(id)),
      this.clearProjectKeywordsCache(keyword.projectId),
      this.clearWorkspaceKeywordsCache(keyword.workspaceId),
    ]);

    return { type: 'success', data: keyword } as const;
  }

  /**
   * Simple update for specific fields without recreating the keyword
   * Use this for updating fields like agentsAtWork that don't affect keyword processing
   */
  public static async updateKeywordFields(
    keywordId: KeywordId,
    updateFields: Partial<Pick<KeywordDTO, 'agentsAtWork' | 'status' | 'aiProviderErrorStatus'>>
  ) {
    const docRef = this.collection.doc(keywordId);
    const doc = await docRef.get();

    if (!doc.exists) {
      return { type: 'not_found' } as const;
    }

    const updateData = {
      ...updateFields,
      updatedAt: firestore.Timestamp.now(),
    };

    await docRef.update(updateData);

    // Clear cache
    await redis.del(redisKeys.keyword.byId(keywordId));

    return { type: 'success' } as const;
  }

  public static async deleteKeyword(id: KeywordId) {
    const docRef = this.collection.doc(id);
    const processingStatusDocRef = this.processingStatusCollection.doc(id);

    const doc = await docRef.get();

    if (!doc.exists) {
      return { type: 'not_found' } as const;
    }

    const keyword = doc.data() as KeywordDTO;

    // Use batch for atomic writes
    const batch = this.db.batch();
    batch.delete(docRef);
    batch.delete(processingStatusDocRef);
    await batch.commit();

    await Promise.all([
      WorkspaceUsageService.decrementKeywords(keyword.workspaceId),
      this.deleteKeywordTriggerMappings({ keywordId: id, projectId: keyword.projectId }),
    ]);

    await Promise.all([
      this.clearProjectKeywordsCache(keyword.projectId),
      this.clearWorkspaceKeywordsCache(keyword.workspaceId),
      this.clearProjectKeywordsCountCache(keyword.projectId),
    ]);

    return { type: 'success' } as const;
  }

  public static async deleteKeywordsByProjectId(projectId: ProjectId, workspaceId: WorkspaceId) {
    const snapshot = await this.collection.where('projectId', '==', projectId).get();

    if (!snapshot.empty) {
      const batch = this.db.batch();
      snapshot.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();

      await Promise.all([
        WorkspaceUsageService.decrementKeywords(workspaceId, snapshot.size),
        this.deleteKeywordTriggerMappings({ projectId }),
      ]);
    }

    await Promise.all([
      this.clearProjectKeywordsCache(projectId),
      this.clearWorkspaceKeywordsCache(workspaceId),
      this.clearProjectKeywordsCountCache(projectId),
    ]);

    return { type: 'success' } as const;
  }

  public static async getProjectKeywords(projectId: ProjectId) {
    const dataFn = async () => {
      const snapshot = await this.collection
        .where('projectId', '==', projectId)
        .orderBy('createdAt', 'desc')
        .get();

      return snapshot.docs.map((doc) => mapKeywordDTOToKeyword(doc.data() as KeywordDTO));
    };

    return wrapRedis(redisKeys.project.keywords(projectId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  public static async getProjectKeywordsCount(projectId: ProjectId) {
    const dataFn = async () => {
      const snapshot = await this.collection.where('projectId', '==', projectId).count().get();

      return snapshot.data().count;
    };

    return wrapRedis(redisKeys.project.keywordsCount(projectId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  public static async getWorkspaceKeywords(workspaceId: WorkspaceId) {
    const dataFn = async () => {
      const snapshot = await this.collection
        .where('workspaceId', '==', workspaceId)
        .orderBy('createdAt', 'desc')
        .get();

      return snapshot.docs.map((doc) => mapKeywordDTOToKeyword(doc.data() as KeywordDTO));
    };

    return wrapRedis(redisKeys.workspace.keywords(workspaceId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  /**
   * Atomically update a single platform's credit-limited state on a keyword.
   * Uses Firestore dot-notation so concurrent writes from different platform
   * workflows don't overwrite each other.
   */
  public static async setCreditLimitedPlatform(
    keywordId: KeywordId,
    platform: string,
    isCreditLimited: boolean
  ) {
    const docRef = this.collection.doc(keywordId);

    await docRef.update({
      [`creditLimitedPlatforms.${platform}`]: isCreditLimited,
      updatedAt: firestore.Timestamp.now(),
    });

    await redis.del(redisKeys.keyword.byId(keywordId));

    return { type: 'success' } as const;
  }

  /**
   * Get workspace keywords that have at least one credit-limited platform.
   * Queries Firestore directly (bypasses cache) to ensure fresh state.
   */
  public static async getCreditLimitedKeywords(workspaceId: WorkspaceId) {
    const snapshot = await this.collection.where('workspaceId', '==', workspaceId).get();

    return snapshot.docs
      .map((doc) => mapKeywordDTOToKeyword(doc.data() as KeywordDTO))
      .filter(
        (keyword) =>
          keyword.creditLimitedPlatforms &&
          Object.values(keyword.creditLimitedPlatforms).some((v) => v === true)
      );
  }

  /**
   * Get keyword processing status
   * @param keywordId - The keyword ID
   * @returns The processing status or not_found
   */
  public static async getKeywordProcessingStatus(keywordId: KeywordId) {
    const dataFn = async () => {
      const doc = await this.processingStatusCollection.doc(keywordId).get();

      if (!doc.exists) {
        return { type: 'not_found' } as const;
      }

      return { type: 'success', data: doc.data() as KeywordProcessingStatusDTO } as const;
    };

    return wrapRedis(redisKeys.keyword.processingStatus(keywordId), dataFn, {
      expireIn: 60, // 1 minute
    });
  }

  /**
   * Create or update keyword processing status
   * @param keywordId - The keyword ID
   * @param status - The processing status data
   * @returns Success status
   */
  public static async upsertKeywordProcessingStatus(
    keywordId: KeywordId,
    status: Partial<KeywordProcessingStatusDTO>
  ) {
    const docRef = this.processingStatusCollection.doc(keywordId);

    if (status.createdAt && status.lastCompletedAt) {
      // Creating new status - since these are the only fields we set
      await docRef.set(status);
    } else {
      // Updating existing status
      await docRef.update(status);
    }

    // Clear cache
    await redis.del(redisKeys.keyword.processingStatus(keywordId));

    return { type: 'success' } as const;
  }
}
