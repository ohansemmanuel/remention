import { Timestamp } from 'firebase-admin/firestore';

import { UserId } from '@app/domains/User/User.types/UserId';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { SupportedMessagingIntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';

import { NotificationSettingId } from './NotificationSettingId';

export type NotificationSettingDTO = {
  id: NotificationSettingId;
  workspaceId: WorkspaceId;
  projectId: ProjectId;
  createdBy: UserId;

  platform: SupportedMessagingIntegrationProvider;
  platformUserId: string;

  keywordId: KeywordId | 'all';
  relevance: ('high' | 'medium' | 'low')[];

  enabled: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
};
