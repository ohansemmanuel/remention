import { Timestamp } from 'firebase-admin/firestore';

import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { ProjectId } from './ProjectId';

export type ProjectDTO = {
  id: ProjectId;
  name: string;
  slug: string; // unique slug for the project (unique per workspace)

  url: string;
  title: string;
  image: string | null;
  description: string | null;
  replyInstruction: string | null;

  workspaceId: WorkspaceId;
  createdBy: UserId;

  createdAt: Timestamp;
  updatedAt: Timestamp;
};
