import { Timestamp } from 'firebase-admin/firestore';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

export type ReadMentionDTO = {
  id: string; // auto-generated
  url: string;

  projectId: ProjectId;
  workspaceId: WorkspaceId;

  readAt: Timestamp;
};
