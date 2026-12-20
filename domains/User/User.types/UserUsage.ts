import { Timestamp } from 'firebase-admin/firestore';
import { UserId } from './UserId';

export type UserUsageDTO = {
  userId: UserId;

  // Current usage
  currentWorkspaces: number;

  // Limits based on subscription tier
  maxWorkspaces: number;

  // Timestamps
  lastUpdated: Timestamp;
};

export type UserUsage = Omit<UserUsageDTO, 'lastUpdated'> & {
  lastUpdated: number;
};
