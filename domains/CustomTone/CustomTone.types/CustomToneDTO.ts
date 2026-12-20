import { Timestamp } from 'firebase-admin/firestore';

import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { CustomToneId } from './CustomToneId';

export type CustomToneDTO = {
  id: CustomToneId;
  name: string;
  style: string;
  summary: string;
  userExamples: string[];

  createdAt: Timestamp;
  updatedAt: Timestamp;

  createdBy: UserId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};
