import { Timestamp } from 'firebase-admin/firestore';
import { UserId } from '@app/domains/User/User.types/UserId';

export type EmailDigestFrequency = 'daily' | 'weekly' | 'never';

export interface UserEmailPreferencesDTO {
  userId: UserId;
  frequency: EmailDigestFrequency;
  /**
   * Last time an email digest was sent
   */
  lastSentAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserEmailPreferences {
  userId: UserId;
  frequency: EmailDigestFrequency;
  lastSentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Default preferences for new users (opt-out approach)
 */
export const DEFAULT_EMAIL_DIGEST_FREQUENCY: EmailDigestFrequency = 'weekly';
