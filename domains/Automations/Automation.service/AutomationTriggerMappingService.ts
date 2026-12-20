import { firestore } from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';

import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';

import {
  AutomationTriggerMappingDTO,
  AutomationTriggerMapping,
} from '../Automation.types/AutomationTriggerMapping';

initializeFirebaseAdmin();

export class AutomationTriggerMappingService {
  private static db = firestore();

  private static collection = this.db.collection('automation_trigger_mappings');

  private static async clearTriggerMappingsCache(
    triggerId: KeywordId,
    projectId: ProjectId
  ): Promise<void> {
    await redis.del(redisKeys.automationTriggerMapping.byTriggerId(triggerId, projectId));
  }

  private static mapDTOToMapping(dto: AutomationTriggerMappingDTO): AutomationTriggerMapping {
    return {
      ...dto,
      createdAt: dto.createdAt.toMillis(),
      updatedAt: dto.updatedAt.toMillis(),
    };
  }

  /**
   * Creates a new mapping between a trigger ID and an automation ID.
   * If the triggerId is already mapped to the automationId, updates the existing mapping.
   */
  public static async createMapping({
    triggerId,
    automationId,
    projectId,
    workspaceId,
  }: {
    triggerId: KeywordId;
    automationId: AutomationId;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
  }) {
    const existingSnapshot = await this.collection
      .where('triggerId', '==', triggerId)
      .where('automationId', '==', automationId)
      .limit(1)
      .get();

    const now = Timestamp.now();

    if (!existingSnapshot.empty) {
      const docId = existingSnapshot.docs[0].id;
      const updateData: Partial<AutomationTriggerMappingDTO> = {
        updatedAt: now,
      };

      await this.collection.doc(docId).update(updateData);
    } else {
      const mappingDTO: AutomationTriggerMappingDTO = {
        triggerId,
        automationId,
        projectId,
        workspaceId,
        createdAt: now,
        updatedAt: now,
      };

      await this.collection.add(mappingDTO);
    }

    // Clear caches
    await this.clearTriggerMappingsCache(triggerId, projectId);

    return { type: 'success' } as const;
  }

  /**
   * Gets all mappings for a trigger ID
   */
  public static async getMappingsByTriggerId(triggerId: KeywordId, projectId: ProjectId) {
    const dataFn = async () => {
      const snapshot = await this.collection
        .where('triggerId', '==', triggerId)
        .where('projectId', '==', projectId)
        .orderBy('createdAt', 'desc')
        .get();

      return snapshot.docs.map((doc) =>
        this.mapDTOToMapping(doc.data() as AutomationTriggerMappingDTO)
      );
    };

    return wrapRedis(redisKeys.automationTriggerMapping.byTriggerId(triggerId, projectId), dataFn, {
      expireIn: 60 * 10, // 10 minutes
      skipCacheIfEmpty: true,
    });
  }

  /**
   * Deletes all mappings for a trigger ID
   */
  public static async deleteMappingsByTriggerId(triggerId: KeywordId, projectId: ProjectId) {
    return this.deleteMappings(
      this.collection.where('triggerId', '==', triggerId).where('projectId', '==', projectId),
      projectId
    );
  }

  /**
   * Deletes the mappings in a query and clears their caches
   */
  private static async deleteMappings(query: FirebaseFirestore.Query, projectId: ProjectId) {
    const snapshot = await query.get();

    if (snapshot.empty) {
      return { type: 'no_mappings_found' } as const;
    }

    const triggerIds = snapshot.docs.map(
      (doc) => (doc.data() as AutomationTriggerMappingDTO).triggerId
    );

    // Delete each mapping
    const batch = this.db.batch();

    snapshot.docs.forEach((doc) => {
      batch.delete(doc.ref);
    });

    await batch.commit();

    await Promise.all(
      [...new Set(triggerIds)].map((triggerId) =>
        this.clearTriggerMappingsCache(triggerId, projectId)
      )
    );

    return { type: 'success' } as const;
  }

  public static async deleteMappingsByAutomationId(
    automationId: AutomationId,
    projectId: ProjectId
  ) {
    return this.deleteMappings(
      this.collection.where('automationId', '==', automationId).where('projectId', '==', projectId),
      projectId
    );
  }

  /**
   * Deletes all mappings of a project, e.g. when its keywords are deleted with it
   */
  public static async deleteMappingsByProjectId(projectId: ProjectId) {
    return this.deleteMappings(this.collection.where('projectId', '==', projectId), projectId);
  }
}
