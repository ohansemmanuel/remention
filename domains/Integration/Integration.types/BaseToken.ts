import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { IntegrationProvider } from './IntegrationProvider';

export type BaseToken = {
  userId: UserId;
  createdAt: number;
  updatedAt: number;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  platformUserId: string; // A unique identifier for the user on the platform
  platformUserName: string; // The name of the user on the platform
  platform: IntegrationProvider;
};
