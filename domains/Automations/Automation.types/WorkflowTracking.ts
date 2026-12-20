import { firestore } from 'firebase-admin';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { AutomationId } from './AutomationId';

/**
 * Supported workflow types with their unique identification patterns
 */
export type WorkflowType = 'keyword_mentions' | 'reddit_karma_builder';

/**
 * Base workflow tracking data
 */
type BaseActiveWorkflowDTO = {
  /** Unique ID for this workflow tracking entry */
  id: string;
  /** Type of workflow being tracked */
  workflowType: WorkflowType;
  /** The project this workflow belongs to */
  projectId: ProjectId;
  /** The workspace this workflow belongs to */
  workspaceId: WorkspaceId;
  /** Upstash workflow run ID for cancellation */
  workflowRunId: string;
  /** When this workflow was started */
  createdAt: firestore.Timestamp;
  /** Last time this workflow entry was updated */
  updatedAt: firestore.Timestamp;
  /** Workflow URL endpoint */
  workflowUrl: string;
};

/**
 * Keyword mentions workflow tracking (processMentionsWorkflow)
 * One active workflow per (platform, keywordId) combination
 */
export type KeywordMentionsWorkflowDTO = BaseActiveWorkflowDTO & {
  workflowType: 'keyword_mentions';
  /** The keyword this workflow is processing */
  keywordId: KeywordId;
  /** The platform being processed */
  platform: MentionPlatform;
  /** Additional metadata specific to keyword mentions workflow */
  metadata: {
    /** Type of workflow task */
    taskType: 'fetch_and_process_keyword_mentions' | 'subsequent_keyword_task';
  };
};

/**
 * Reddit karma builder workflow tracking (redditKarmaBuilderWorkflow)
 * One active workflow per automationId
 */
export type RedditKarmaBuilderWorkflowDTO = BaseActiveWorkflowDTO & {
  workflowType: 'reddit_karma_builder';
  /** The automation this workflow is processing */
  automationId: AutomationId;
  /** Additional metadata specific to reddit karma builder workflow */
  metadata: {
    /** Subreddit being processed */
    subreddit: string;
    /** Trigger mode */
    triggerMode: 'standard' | 'advanced';
  };
};

/**
 * Union type for all active workflow DTOs
 */
export type ActiveWorkflowDTO = KeywordMentionsWorkflowDTO | RedditKarmaBuilderWorkflowDTO;

/**
 * Utility types for creating new active workflow entries
 */
export type CreateKeywordMentionsWorkflowParams = {
  keywordId: KeywordId;
  platform: MentionPlatform;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  workflowRunId: string;
  taskType: 'fetch_and_process_keyword_mentions' | 'subsequent_keyword_task';
  workflowUrl: string;
};

export type CreateRedditKarmaBuilderWorkflowParams = {
  automationId: AutomationId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  workflowRunId: string;
  workflowUrl: string;
  subreddit: string;
  triggerMode: 'standard' | 'advanced';
};

export type CreateActiveWorkflowParams =
  | ({ workflowType: 'keyword_mentions' } & CreateKeywordMentionsWorkflowParams)
  | ({ workflowType: 'reddit_karma_builder' } & CreateRedditKarmaBuilderWorkflowParams);

/**
 * Client-friendly type for active workflows
 */
export type ActiveWorkflow = Omit<ActiveWorkflowDTO, 'createdAt' | 'updatedAt'> & {
  createdAt: number;
  updatedAt: number;
};
