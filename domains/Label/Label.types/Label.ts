import { Timestamp } from 'firebase-admin/firestore';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

export type Label = {
  id: string;
  value: string;
  description?: string;
  projectId: string;
  workspaceId: WorkspaceId;
  color?: string;
  createdBy: string;
  createdAt: Timestamp;
};
