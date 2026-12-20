import { Timestamp } from 'firebase-admin/firestore';

import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { AutomationId } from './AutomationId';

export type AutomationTriggerMappingDTO = {
  triggerId: KeywordId;
  automationId: AutomationId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type AutomationTriggerMapping = Omit<
  AutomationTriggerMappingDTO,
  'createdAt' | 'updatedAt'
> & {
  createdAt: number;
  updatedAt: number;
};
