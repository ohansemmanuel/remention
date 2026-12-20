import { Timestamp } from 'firebase-admin/firestore';

import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

export type WorkspaceMemberProjectAccessDTO = {
  id: string;
  projectId: ProjectId;
  modifiedAt: Timestamp;
  workspaceId: WorkspaceId;
  workspaceMemberId: string;
  hasAccess: boolean; // false = explicitly denied, true = explicitly granted
  modifiedBy: UserId; // admin who made the change
};
