import { Timestamp } from 'firebase-admin/firestore';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { SourceId } from './SourceId';

type Status = 'saving' | 'error' | 'extracting' | 'formatting' | 'vectorizing' | 'completed';

export type TextSourceBlockStatDTO = {
  id: string;
  blockId: string;
  sourceId: SourceId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  status: Status;
  error?: string;
  title?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
};
