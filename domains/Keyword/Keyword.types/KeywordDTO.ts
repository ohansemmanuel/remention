import { Timestamp } from 'firebase-admin/firestore';

import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { KeywordId } from './KeywordId';

export type KeywordDTO = {
  id: KeywordId;
  value: string;
  createdBy: UserId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;

  createdAt: Timestamp;
  updatedAt: Timestamp;

  query?: string | null;
  ratingFocus?: string | null;

  agentsAtWork?: boolean | null;

  creditLimitedPlatforms?: Record<string, boolean> | null;

  /**
   * HTTP status (401 or 403) of the AI provider rejecting the API key while
   * rating this keyword's mentions. Cleared once rating works again
   */
  aiProviderErrorStatus?: number | null;

  status: 'active' | 'paused';
};
