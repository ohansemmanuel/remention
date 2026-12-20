import { firestore } from 'firebase-admin';

import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { assertNever } from '@app/utils/assertNever';
import { redisKeys } from '@app/constants/redisKeys';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceUsageService } from '@app/domains/Workspace/Workspace.service/WorkspaceUsageService';
import { PlanService, PlanCheckResult } from '@app/domains/Payment/Payment.service/PlanService';

import { Automation } from '../Automation.types/Automation';
import { AutomationId } from '../Automation.types/AutomationId';
import { AutomationFlow } from '../Automation.types/AutomationFlow';
import { createAutomationId } from '../Automation.utils/createAutomationId';
import {
  queueAutomationPreviewImage,
  queueAutomationPreviewImageRefresh,
  queueAutomationPreviewImageDeletion,
} from '../Automation.utils/queueAutomationPreviewImage';
import {
  AutomationDTO,
  AutomationStatus,
  AutomationTemplate,
} from '../Automation.types/AutomationDTO';
import { mapAutomationDTOToAutomation } from '../Automation.utils/mapAutomationDTOToAutomation';
import { AutomationTriggerMappingService } from './AutomationTriggerMappingService';
import { validateWorkflow } from '../Automation.utils/validateWorkflow';

initializeFirebaseAdmin();

type CreateNewAutomationParams = {
  name: string;
  createdBy: UserId;
  projectId: ProjectId;
  flow: AutomationFlow;
  workspaceId: WorkspaceId;
  description: string | null;
  metadata?: {
    template?: AutomationTemplate;
  };
};

export class AutomationService {
  private static db = firestore();

  private static collection = this.db.collection('automations');

  private static async clearWorkspaceAutomationsCache(workspaceId: WorkspaceId): Promise<void> {
    await redis.del(redisKeys.workspace.automations(workspaceId));
  }

  private static async clearProjectAutomationsCache(projectId: ProjectId): Promise<void> {
    await redis.del(redisKeys.project.automations(projectId));
  }

  private static async clearAutomationByIdCache(automationId: AutomationId): Promise<void> {
    await redis.del(redisKeys.automation.byId(automationId));
  }

  /**
   * Creates a new automation in draft status
   */
  public static async createNewAutomation({
    name,
    flow,
    createdBy,
    projectId,
    workspaceId,
    description,
    metadata = {},
  }: CreateNewAutomationParams): Promise<{ type: 'success'; data: Automation }> {
    const dto: AutomationDTO = {
      flow,
      name,
      createdBy,
      projectId,
      description,
      workspaceId,
      status: 'DRAFT',
      id: createAutomationId(),
      createdAt: firestore.Timestamp.now(),
      updatedAt: firestore.Timestamp.now(),
      metadata: Object.keys(metadata).length > 0 ? metadata : null,
    };

    await this.collection.doc(dto.id).set(dto);

    await Promise.all([
      this.clearWorkspaceAutomationsCache(workspaceId),
      this.clearProjectAutomationsCache(projectId),
      queueAutomationPreviewImage(dto.id),
    ]);

    return {
      type: 'success',
      data: mapAutomationDTOToAutomation(dto),
    } as const;
  }

  /**
   * Duplicates an automation in draft status with a new ID
   */
  public static async duplicateAutomation({
    automationId,
    createdBy,
  }: {
    automationId: AutomationId;
    createdBy: UserId;
  }) {
    const automationSnapshot = await this.collection.doc(automationId).get();

    if (!automationSnapshot.exists) {
      return { type: 'automation_not_found' } as const;
    }

    const automationData = automationSnapshot.data() as AutomationDTO;

    const dto: AutomationDTO = {
      ...automationData,
      id: createAutomationId(),
      createdBy,
      status: 'DRAFT',
      createdAt: firestore.Timestamp.now(),
      updatedAt: firestore.Timestamp.now(),
      name: `${automationData.name} (Copy)`,
      metadata: automationData.metadata ?? null,
    };

    await this.collection.doc(dto.id).set(dto);

    await Promise.all([
      this.clearWorkspaceAutomationsCache(automationData.workspaceId),
      this.clearProjectAutomationsCache(automationData.projectId),
      queueAutomationPreviewImage(dto.id),
    ]);

    return {
      type: 'success',
      data: mapAutomationDTOToAutomation(dto),
    } as const;
  }

  /**
   * Gets an automation by ID
   */
  public static async getAutomationById(automationId: AutomationId) {
    const dataFn = async () => {
      const snapshot = await this.collection.doc(automationId).get();

      if (!snapshot.exists) {
        return { type: 'automation_not_found' } as const;
      }

      return {
        type: 'success',
        data: mapAutomationDTOToAutomation(snapshot.data() as AutomationDTO),
      } as const;
    };

    return wrapRedis(redisKeys.automation.byId(automationId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
      skipCacheIfEmpty: 'data',
    });
  }

  /**
   * Gets all automations for a workspace
   */
  public static async getAutomationsByWorkspaceId(workspaceId: WorkspaceId) {
    const dataFn = async () => {
      const snapshot = await this.collection
        .where('workspaceId', '==', workspaceId)
        .orderBy('createdAt', 'desc')
        .get();

      return snapshot.docs.map((doc) => mapAutomationDTOToAutomation(doc.data() as AutomationDTO));
    };

    return wrapRedis(redisKeys.workspace.automations(workspaceId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  /**
   * Updates an automation specifically to LIVE status
   * Returns an array of validation errors if the workflow is invalid
   */
  public static async updateAutomationToLive(automationId: AutomationId) {
    const automationSnapshot = await this.collection.doc(automationId).get();

    if (!automationSnapshot.exists) {
      return { type: 'automation_not_found' } as const;
    }

    const automationData = automationSnapshot.data() as AutomationDTO;
    const { workspaceId, projectId } = automationData;

    const canCreateAutomation = await WorkspaceUsageService.incrementAutomations(
      workspaceId,
      projectId
    );

    if (!canCreateAutomation) {
      return { type: 'workspace_automation_limit_reached' } as const;
    }

    const { nodes, edges } = automationData.flow;

    const validationErrors = validateWorkflow({ nodes, edges });
    const blockingErrors = validationErrors.filter((issue) => issue.severity === 'error');

    if (blockingErrors.length > 0) {
      return { type: 'invalid_workflow', errors: blockingErrors } as const;
    }

    const triggerNodes = automationData.flow.nodes.filter((node) => node.type === 'trigger');

    if (triggerNodes.length > 1) {
      throw new Error('Multiple trigger nodes found in automation');
    }

    const triggerNode = triggerNodes[0];

    if (triggerNode.data.variant === 'keyword_mentions' && triggerNode.data.keyword) {
      await AutomationTriggerMappingService.createMapping({
        triggerId: triggerNode.data.keyword,
        automationId,
        projectId,
        workspaceId,
      });
    }

    // Update the automation to LIVE status
    await this.collection.doc(automationId).update({
      status: 'LIVE',
      updatedAt: firestore.Timestamp.now(),
    });

    // Clear caches
    await Promise.all([
      this.clearWorkspaceAutomationsCache(workspaceId),
      this.clearAutomationByIdCache(automationId),
      this.clearProjectAutomationsCache(projectId),
    ]);

    const automation: Automation = {
      ...mapAutomationDTOToAutomation(automationData),
      status: 'LIVE',
    };

    return {
      type: 'success',
      data: automation,
    } as const;
  }

  /**
   * Gets all automations for a project
   */
  public static async getAutomationsByProjectId(projectId: ProjectId) {
    const dataFn = async () => {
      const snapshot = await this.collection
        .where('projectId', '==', projectId)
        .orderBy('updatedAt', 'desc')
        .get();

      return snapshot.docs.map((doc) => mapAutomationDTOToAutomation(doc.data() as AutomationDTO));
    };

    return wrapRedis(redisKeys.project.automations(projectId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  /**
   * Updates an automation
   * For specifically setting an automation to LIVE status,
   * use the updateAutomationToLive method instead
   */
  public static async updateAutomation({
    flow,
    name,
    status,
    projectId,
    metadata,
    description,
    automationId,
    workspaceId,
  }: {
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    automationId: AutomationId;

    name?: string;
    flow?: AutomationFlow;
    description?: string | null;
    status?: AutomationStatus;
    metadata?: {
      previewImages?: {
        '1200x630': {
          id: string;
          url: string;
        };
      };
    };
  }) {
    const automationSnapshot = await this.collection.doc(automationId).get();

    if (!automationSnapshot.exists) {
      return { type: 'automation_not_found' } as const;
    }

    const updateData: Partial<AutomationDTO> = {
      updatedAt: firestore.Timestamp.now(),
    };

    if (status !== undefined) {
      updateData.status = status;
    }

    if (name !== undefined) {
      updateData.name = name;
    }

    if (description !== undefined) {
      updateData.description = description;
    }

    if (flow !== undefined) {
      updateData.flow = flow;
    }

    if (metadata !== undefined) {
      updateData.metadata = metadata;
    }

    await this.collection.doc(automationId).update(updateData);

    /**
     * If transitioning from LIVE to PAUSED, decrement the automation count
     * So that the user can publish more automations (as paused doesn't count towards the limit)
     */
    if (status === 'PAUSED') {
      await WorkspaceUsageService.decrementAutomations(workspaceId, projectId);
    }

    await queueAutomationPreviewImageRefresh(automationSnapshot.data() as AutomationDTO, flow);

    // Clear caches
    await Promise.all([
      this.clearWorkspaceAutomationsCache(workspaceId),
      this.clearAutomationByIdCache(automationId),
      this.clearProjectAutomationsCache(projectId),
    ]);

    // Get updated data
    const updatedSnapshot = await this.collection.doc(automationId).get();

    return {
      type: 'success',
      data: mapAutomationDTOToAutomation(updatedSnapshot.data() as AutomationDTO),
    } as const;
  }

  /**
   * Deletes an automation
   */
  public static async deleteAutomation(automationId: AutomationId) {
    const automationSnapshot = await this.collection.doc(automationId).get();

    if (!automationSnapshot.exists) {
      return { type: 'automation_not_found' } as const;
    }

    const automationData = automationSnapshot.data() as AutomationDTO;
    const { workspaceId, projectId, status } = automationData;

    try {
      // Delete the automation and its trigger mappings
      await Promise.all([
        this.collection.doc(automationId).delete(),
        AutomationTriggerMappingService.deleteMappingsByAutomationId(automationId, projectId),

        status === 'LIVE'
          ? WorkspaceUsageService.decrementAutomations(workspaceId, projectId)
          : Promise.resolve(),
      ]);

      await Promise.all([
        this.clearWorkspaceAutomationsCache(workspaceId),
        this.clearAutomationByIdCache(automationId),
        this.clearProjectAutomationsCache(projectId),
        queueAutomationPreviewImageDeletion(automationData),
      ]);

      return { type: 'success' } as const;
    } catch (error) {
      return {
        type: 'error',
        message: error instanceof Error ? error.message : 'Failed to delete automation',
      } as const;
    }
  }

  /**
   * Saves a generated preview image (`AutomationPreviewImageService`)
   */
  public static async setPreviewImage(
    automationId: AutomationId,
    image: { id: string; url: string }
  ) {
    const docRef = this.collection.doc(automationId);
    const automationSnapshot = await docRef.get();

    if (!automationSnapshot.exists) {
      return { type: 'automation_not_found' } as const;
    }

    const { workspaceId, projectId } = automationSnapshot.data() as AutomationDTO;

    await docRef.update({
      'metadata.previewImages.1200x630': { ...image, lastUpdated: firestore.Timestamp.now() },
    });

    await Promise.all([
      this.clearWorkspaceAutomationsCache(workspaceId),
      this.clearAutomationByIdCache(automationId),
      this.clearProjectAutomationsCache(projectId),
    ]);

    return { type: 'success' } as const;
  }

  /**
   * Unlinks a template from an automation by setting metadata.template to null
   */
  public static async unlinkAutomationTemplate({
    automationId,
    projectId,
    workspaceId,
  }: {
    automationId: AutomationId;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
  }) {
    const automationSnapshot = await this.collection.doc(automationId).get();

    if (!automationSnapshot.exists) {
      return { type: 'automation_not_found' } as const;
    }

    await this.collection.doc(automationId).update({
      'metadata.template': firestore.FieldValue.delete(),
      updatedAt: firestore.Timestamp.now(),
    });

    await Promise.all([
      this.clearWorkspaceAutomationsCache(workspaceId),
      this.clearAutomationByIdCache(automationId),
      this.clearProjectAutomationsCache(projectId),
    ]);

    return {
      type: 'success',
    } as const;
  }

  /**
   * Verifies if a workspace's plan allows them to publish automations with premium features
   */
  public static async verifyPlanForBusinessOnlyAutomation(
    automationId: AutomationId
  ): Promise<PlanCheckResult> {
    /**
     * When billing is disabled (self-hosted mode),
     * PlanService.checkWorkspacePlanAccess authorizes every workspace.
     */
    const automation = await this.getAutomationById(automationId);

    switch (automation.type) {
      case 'automation_not_found':
        return { type: 'not_found' };

      case 'success': {
        const { workspaceId, flow } = automation.data;

        const triggerNodes = flow.nodes.filter((node) => node.type === 'trigger');

        const hasBusinessOnlyTriggers = triggerNodes.some(
          /**
           * new_subreddit_post (Reddit-specific node requiring business plan)
           */
          (node) => node.data && node.data.variant === 'new_subreddit_post'
        );

        if (hasBusinessOnlyTriggers) {
          return PlanService.checkWorkspacePlanAccess(workspaceId, 'max');
        }

        // Check for PRO/MAX only action nodes
        const actionNodes = flow.nodes.filter((node) => node.type === 'action');

        const hasWebhookNode = actionNodes.some(
          /**
           * webhook (Webhook node requiring PRO or MAX plan)
           */
          (node) => node.data && node.data.variant === 'webhook'
        );

        if (hasWebhookNode) {
          return PlanService.checkWorkspacePlanAccess(workspaceId, 'pro', 'webhooks');
        }

        return { type: 'authorized' };
      }

      default:
        return assertNever(automation);
    }
  }
}
