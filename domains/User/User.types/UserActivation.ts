import { Timestamp } from 'firebase-admin/firestore';
import { UserId } from './UserId';

export type UserActivationDTO = {
  userId: UserId;

  // First-time activation flags
  hasFirstLogin: boolean;
  hasFirstProjectCreation: boolean;
  hasFirstMentionReplyGeneration: boolean;
  hasFirstReplyPost: boolean;

  // Timestamps for activation events
  firstLoginAt?: Timestamp;
  firstProjectCreationAt?: Timestamp;
  firstMentionReplyGenerationAt?: Timestamp;
  firstReplyPostAt?: Timestamp;

  // Metadata
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type UserActivation = {
  userId: UserId;

  // First-time activation flags
  hasFirstLogin: boolean;
  hasFirstProjectCreation: boolean;
  hasFirstMentionReplyGeneration: boolean;
  hasFirstReplyPost: boolean;

  // Timestamps for activation events
  firstLoginAt?: Date;
  firstProjectCreationAt?: Date;
  firstMentionReplyGenerationAt?: Date;
  firstReplyPostAt?: Date;

  // Metadata
  createdAt: Date;
  updatedAt: Date;
};
