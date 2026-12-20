import { Timestamp } from 'firebase-admin/firestore';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { HumaniserId } from './HumaniserId';

export type HumaniserDTO = {
  id: HumaniserId;
  originalText: string;
  humanisedText: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};
