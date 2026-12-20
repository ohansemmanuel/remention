import { Timestamp } from 'firebase-admin/firestore';
import { UserId } from '@app/domains/User/User.types/UserId';

import { WorkspaceId } from './WorkspaceId';

export type WorkspaceMemberRole = 'admin' | 'member';

export type WorkspaceMemberDTO = {
  userId: UserId;
  email: string; // denormalized for quick access
  name: string; // denormalized for quick access
  avatar: string | null; // denormalized for quick access
  joinedAt: Timestamp;
  workspaceId: WorkspaceId;
  role: WorkspaceMemberRole;
};
