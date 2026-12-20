import { Logger } from 'tslog';
import { firestore } from 'firebase-admin';
import { Client } from '@upstash/workflow';

import { assertNever } from '@app/utils/assertNever';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';

import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';

import {
  ActiveWorkflow,
  ActiveWorkflowDTO,
  CreateActiveWorkflowParams,
  KeywordMentionsWorkflowDTO,
  RedditKarmaBuilderWorkflowDTO,
} from '../Automation.types/WorkflowTracking';
import { AutomationId } from '../Automation.types/AutomationId';

initializeFirebaseAdmin();

const logger = new Logger({ name: 'workflow-management-service' });

/**
 * Service for managing active workflow tracking and cancellation
 * Supports multiple workflow types with different identification patterns
 */
export class WorkflowManagementService {
  private static db = firestore();
  private static collection = this.db.collection('active_workflows');
  private static upstashClient = new Client({ token: process.env.QSTASH_TOKEN });

  public static getKeywordMentionsWorkflowTrackingId(
    platform: MentionPlatform,
    keywordId: KeywordId
  ): string {
    return `keyword_mentions_${platform}_${keywordId}`;
  }

  public static getRedditMonitoringTrackingId(automationId: AutomationId): string {
    return `reddit_monitoring_${automationId}`;
  }

  /**
   * Generate unique ID for workflow tracking
   */
  private static generateWorkflowTrackingId(params: CreateActiveWorkflowParams): string {
    switch (params.workflowType) {
      case 'keyword_mentions':
        return this.getKeywordMentionsWorkflowTrackingId(params.platform, params.keywordId);

      case 'reddit_karma_builder':
        return this.getRedditMonitoringTrackingId(params.automationId);

      default:
        return assertNever(params);
    }
  }

  /**
   * Save or update an active workflow
   * Overwrites any existing workflow for the same identifier (last write wins)
   */
  public static async saveActiveWorkflow(params: CreateActiveWorkflowParams): Promise<{
    type: 'success';
    data: ActiveWorkflow;
  }> {
    const workflowTrackingId = this.generateWorkflowTrackingId(params);

    await this.cancelExistingWorkflow(workflowTrackingId);

    // Create new workflow DTO
    let dto: ActiveWorkflowDTO;

    switch (params.workflowType) {
      case 'keyword_mentions': {
        dto = {
          id: workflowTrackingId,
          workflowType: 'keyword_mentions',
          keywordId: params.keywordId,
          platform: params.platform,
          projectId: params.projectId,
          workspaceId: params.workspaceId,
          workflowRunId: params.workflowRunId,
          workflowUrl: params.workflowUrl,
          createdAt: firestore.Timestamp.now(),
          updatedAt: firestore.Timestamp.now(),
          metadata: {
            taskType: params.taskType,
          },
        } satisfies KeywordMentionsWorkflowDTO;
        break;
      }

      case 'reddit_karma_builder': {
        dto = {
          id: workflowTrackingId,
          workflowType: 'reddit_karma_builder',
          automationId: params.automationId,
          projectId: params.projectId,
          workspaceId: params.workspaceId,
          workflowRunId: params.workflowRunId,
          workflowUrl: params.workflowUrl,
          createdAt: firestore.Timestamp.now(),
          updatedAt: firestore.Timestamp.now(),
          metadata: {
            subreddit: params.subreddit,
            triggerMode: params.triggerMode,
          },
        } satisfies RedditKarmaBuilderWorkflowDTO;
        break;
      }

      default:
        return assertNever(params);
    }

    // Overwrite document
    await this.collection.doc(workflowTrackingId).set(dto);

    logger.info('Saved active workflow', {
      workflowType: params.workflowType,
      workflowRunId: params.workflowRunId,
      workflowTrackingId,
    });

    return {
      type: 'success',
      data: this.mapDTOToActiveWorkflow(dto),
    };
  }

  /**
   * Cancel existing workflow if it exists
   */
  private static async cancelExistingWorkflow(workflowTrackingId: string): Promise<void> {
    const doc = await this.collection.doc(workflowTrackingId).get();

    if (doc.exists) {
      const existingWorkflow = doc.data() as ActiveWorkflowDTO;

      await this.upstashClient.cancel({ ids: [existingWorkflow.workflowRunId] });
      logger.info('Cancelled existing workflow', {
        workflowType: existingWorkflow.workflowType,
        workflowRunId: existingWorkflow.workflowRunId,
      });
    }
  }

  /**
   * Get active workflow by keyword mentions identifiers
   */
  public static async getKeywordMentionsWorkflow(
    platform: MentionPlatform,
    keywordId: KeywordId
  ): Promise<
    | { type: 'not_found' }
    | {
        type: 'success';
        data: ActiveWorkflow;
      }
  > {
    const workflowTrackingId = this.getKeywordMentionsWorkflowTrackingId(platform, keywordId);

    const doc = await this.collection.doc(workflowTrackingId).get();

    if (!doc.exists) {
      return { type: 'not_found' };
    }

    const dto = doc.data() as ActiveWorkflowDTO;

    return {
      type: 'success',
      data: this.mapDTOToActiveWorkflow(dto),
    };
  }

  /**
   * Get active workflow by automation ID
   */
  public static async getRedditMonitoringWorkflow(automationId: AutomationId): Promise<
    | { type: 'not_found' }
    | {
        type: 'success';
        data: ActiveWorkflow;
      }
  > {
    const workflowTrackingId = this.getRedditMonitoringTrackingId(automationId);

    const doc = await this.collection.doc(workflowTrackingId).get();

    if (!doc.exists) {
      return { type: 'not_found' };
    }

    const dto = doc.data() as ActiveWorkflowDTO;

    return {
      type: 'success',
      data: this.mapDTOToActiveWorkflow(dto),
    };
  }

  /**
   * Get all active workflows for a keyword (across all platforms)
   */
  public static async getActiveWorkflowsByKeyword(keywordId: KeywordId): Promise<ActiveWorkflow[]> {
    const snapshot = await this.collection
      .where('workflowType', '==', 'keyword_mentions')
      .where('keywordId', '==', keywordId)
      .get();

    return snapshot.docs.map((doc) => this.mapDTOToActiveWorkflow(doc.data() as ActiveWorkflowDTO));
  }

  /**
   * Cancel a specific keyword mentions workflow by platform and keyword
   */
  public static async cancelKeywordMentionsWorkflow(
    platform: MentionPlatform,
    keywordId: KeywordId
  ): Promise<
    | { type: 'not_found' }
    | {
        type: 'success';
        data: {
          cancelledWorkflowId: string;
          platform: MentionPlatform;
          keywordId: KeywordId;
        };
      }
    | {
        type: 'error';
        message: string;
      }
  > {
    const workflowTrackingId = this.getKeywordMentionsWorkflowTrackingId(platform, keywordId);

    const doc = await this.collection.doc(workflowTrackingId).get();

    if (!doc.exists) {
      return { type: 'not_found' };
    }

    const workflow = doc.data() as KeywordMentionsWorkflowDTO;

    try {
      // Cancel the workflow with Upstash
      try {
        await this.upstashClient.cancel({ ids: [workflow.workflowRunId] });
        logger.info('Successfully cancelled workflow with Upstash', {
          platform,
          keywordId,
          workflowRunId: workflow.workflowRunId,
        });
      } catch (upstashError) {
        logger.warn('Failed to cancel workflow with Upstash, proceeding with cleanup', {
          platform,
          keywordId,
          workflowRunId: workflow.workflowRunId,
          error: upstashError instanceof Error ? upstashError.message : String(upstashError),
        });
      }

      // Remove from database
      await this.collection.doc(workflowTrackingId).delete();

      logger.info('Cancelled keyword mentions workflow', {
        platform,
        keywordId,
        workflowRunId: workflow.workflowRunId,
      });

      return {
        type: 'success',
        data: {
          cancelledWorkflowId: workflow.workflowRunId,
          platform,
          keywordId,
        },
      };
    } catch (error) {
      logger.error('Failed to cancel keyword mentions workflow', {
        platform,
        keywordId,
        workflowRunId: workflow.workflowRunId,
        error: error instanceof Error ? error.message : String(error),
      });

      return {
        type: 'error',
        message: error instanceof Error ? error.message : 'Failed to cancel workflow',
      };
    }
  }

  /**
   * Cancel a Reddit monitoring workflow by automation ID
   */
  public static async cancelRedditMonitoringWorkflow(automationId: AutomationId): Promise<
    | { type: 'not_found' }
    | {
        type: 'success';
        data: {
          cancelledWorkflowId: string;
          automationId: AutomationId;
        };
      }
    | {
        type: 'error';
        message: string;
      }
  > {
    const workflowTrackingId = this.getRedditMonitoringTrackingId(automationId);

    const doc = await this.collection.doc(workflowTrackingId).get();

    if (!doc.exists) {
      return { type: 'not_found' };
    }

    const workflow = doc.data() as RedditKarmaBuilderWorkflowDTO;

    try {
      // Cancel the workflow with Upstash
      try {
        await this.upstashClient.cancel({ ids: [workflow.workflowRunId] });
        logger.info('Successfully cancelled workflow with Upstash', {
          automationId,
          workflowRunId: workflow.workflowRunId,
        });
      } catch (upstashError) {
        logger.warn('Failed to cancel workflow with Upstash, proceeding with cleanup', {
          automationId,
          workflowRunId: workflow.workflowRunId,
          error: upstashError instanceof Error ? upstashError.message : String(upstashError),
        });
      }

      // Remove from database
      await this.collection.doc(workflowTrackingId).delete();

      logger.info('Cancelled Reddit monitoring workflow', {
        automationId,
        workflowRunId: workflow.workflowRunId,
      });

      return {
        type: 'success',
        data: {
          cancelledWorkflowId: workflow.workflowRunId,
          automationId,
        },
      };
    } catch (error) {
      logger.error('Failed to cancel Reddit monitoring workflow', {
        automationId,
        workflowRunId: workflow.workflowRunId,
        error: error instanceof Error ? error.message : String(error),
      });

      return {
        type: 'error',
        message: error instanceof Error ? error.message : 'Failed to cancel workflow',
      };
    }
  }

  /**
   * Cancel all workflows for a keyword (across all platforms)
   */
  public static async cancelWorkflowsByKeyword(keywordId: KeywordId): Promise<{
    type: 'success';
    data: {
      totalCancelled: number;
      cancelled: Array<{
        workflowRunId: string;
        platform: MentionPlatform;
        type: 'success' | 'error';
        error?: string;
      }>;
    };
  }> {
    const activeWorkflows = await this.getActiveWorkflowsByKeyword(keywordId);

    if (activeWorkflows.length === 0) {
      logger.info('No active workflows found for keyword', { keywordId });

      return {
        type: 'success',
        data: {
          totalCancelled: 0,
          cancelled: [],
        },
      };
    }

    const cancelled: Array<{
      workflowRunId: string;
      platform: MentionPlatform;
      type: 'success' | 'error';
      error?: string;
    }> = [];

    // Filter and prepare keyword mentions workflows for bulk cancellation
    const keywordWorkflows = activeWorkflows.filter(
      (
        workflow
      ): workflow is ActiveWorkflow & {
        workflowType: 'keyword_mentions';
        platform: MentionPlatform;
        keywordId: KeywordId;
      } => workflow.workflowType === 'keyword_mentions'
    );

    if (keywordWorkflows.length === 0) {
      logger.info('No keyword mentions workflows found to cancel', { keywordId });
      return {
        type: 'success',
        data: {
          totalCancelled: 0,
          cancelled: [],
        },
      };
    }

    // Extract all workflow run IDs for bulk cancellation
    const workflowRunIds = keywordWorkflows.map((workflow) => workflow.workflowRunId);

    // Perform bulk cancellation with Upstash
    await this.upstashClient.cancel({ ids: workflowRunIds });

    // Prepare batch deletion for database cleanup
    const batch = this.db.batch();
    const workflowTrackingIds: Array<{
      workflowRunId: string;
      platform: MentionPlatform;
      trackingId: string;
    }> = [];

    // Add all delete operations to the batch
    for (const keywordWorkflow of keywordWorkflows) {
      const workflowTrackingId = this.getKeywordMentionsWorkflowTrackingId(
        keywordWorkflow.platform,
        keywordId
      );

      batch.delete(this.collection.doc(workflowTrackingId));

      workflowTrackingIds.push({
        workflowRunId: keywordWorkflow.workflowRunId,
        platform: keywordWorkflow.platform,
        trackingId: workflowTrackingId,
      });
    }

    // Execute batch deletion
    try {
      await batch.commit();

      // Mark all as successfully cancelled
      for (const workflow of workflowTrackingIds) {
        cancelled.push({
          workflowRunId: workflow.workflowRunId,
          platform: workflow.platform,
          type: 'success',
        });
      }

      logger.info('Successfully deleted workflow tracking documents in batch', {
        keywordId,
        deletedCount: workflowTrackingIds.length,
        workflowRunIds: workflowTrackingIds.map((w) => w.workflowRunId),
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      // Mark all as failed
      for (const workflow of workflowTrackingIds) {
        cancelled.push({
          workflowRunId: workflow.workflowRunId,
          platform: workflow.platform,
          type: 'error',
          error: errorMessage,
        });
      }

      logger.error('Failed to delete workflow tracking documents in batch', {
        keywordId,
        workflowCount: workflowTrackingIds.length,
        error: errorMessage,
        workflowRunIds: workflowTrackingIds.map((w) => w.workflowRunId),
      });
    }

    const totalCancelled = cancelled.filter((item) => item.type === 'success').length;

    logger.info('Completed keyword workflow cancellation', {
      keywordId,
      totalCancelled,
      totalWorkflows: activeWorkflows.length,
    });

    return {
      type: 'success',
      data: {
        cancelled,
        totalCancelled,
      },
    };
  }

  /**
   * Remove keyword mentions workflow tracking entry without cancelling the actual workflow
   * Useful for cleanup after workflow completion
   */
  public static async removeKeywordMentionsWorkflowTracking(
    platform: MentionPlatform,
    keywordId: KeywordId
  ): Promise<{ type: 'success' | 'not_found' }> {
    const workflowTrackingId = this.getKeywordMentionsWorkflowTrackingId(platform, keywordId);

    const doc = await this.collection.doc(workflowTrackingId).get();

    if (!doc.exists) {
      return { type: 'not_found' };
    }

    await this.collection.doc(workflowTrackingId).delete();

    logger.info('Removed keyword mentions workflow tracking', {
      platform,
      keywordId,
    });

    return { type: 'success' };
  }

  /**
   * Remove Reddit monitoring workflow tracking entry without cancelling the actual workflow
   * Useful for cleanup after workflow completion
   */
  public static async removeRedditMonitoringWorkflowTracking(
    automationId: AutomationId
  ): Promise<{ type: 'success' | 'not_found' }> {
    const workflowTrackingId = this.getRedditMonitoringTrackingId(automationId);

    const doc = await this.collection.doc(workflowTrackingId).get();

    if (!doc.exists) {
      return { type: 'not_found' };
    }

    await this.collection.doc(workflowTrackingId).delete();

    logger.info('Removed Reddit monitoring workflow tracking', {
      automationId,
    });

    return { type: 'success' };
  }

  /**
   * Check if there's an active keyword mentions workflow for a specific platform and keyword
   */
  public static async hasActiveKeywordMentionsWorkflow(
    platform: MentionPlatform,
    keywordId: KeywordId
  ): Promise<boolean> {
    const result = await this.getKeywordMentionsWorkflow(platform, keywordId);
    return result.type === 'success';
  }

  /**
   * Check if there's an active Reddit karma builder workflow for a specific automation
   */
  public static async hasActiveRedditKarmaBuilderWorkflow(
    automationId: AutomationId
  ): Promise<boolean> {
    const result = await this.getRedditMonitoringWorkflow(automationId);
    return result.type === 'success';
  }

  /**
   * Get count of active workflows for a keyword
   */
  public static async getActiveWorkflowCount(keywordId: KeywordId): Promise<number> {
    const activeWorkflows = await this.getActiveWorkflowsByKeyword(keywordId);
    return activeWorkflows.length;
  }

  /**
   * Get all active workflows by project ID (useful for project-level management)
   */
  public static async getActiveWorkflowsByProject(projectId: ProjectId): Promise<ActiveWorkflow[]> {
    const snapshot = await this.collection.where('projectId', '==', projectId).get();

    return snapshot.docs.map((doc) => this.mapDTOToActiveWorkflow(doc.data() as ActiveWorkflowDTO));
  }

  /**
   * Get all active workflows by workspace ID (useful for workspace-level management)
   */
  public static async getActiveWorkflowsByWorkspace(
    workspaceId: WorkspaceId
  ): Promise<ActiveWorkflow[]> {
    const snapshot = await this.collection.where('workspaceId', '==', workspaceId).get();

    return snapshot.docs.map((doc) => this.mapDTOToActiveWorkflow(doc.data() as ActiveWorkflowDTO));
  }

  /**
   * Map DTO to client-friendly format
   */
  private static mapDTOToActiveWorkflow(dto: ActiveWorkflowDTO): ActiveWorkflow {
    return {
      ...dto,
      createdAt: dto.createdAt.toMillis(),
      updatedAt: dto.updatedAt.toMillis(),
    };
  }
}
