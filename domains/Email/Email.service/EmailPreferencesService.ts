import { Logger } from 'tslog';
import { Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { redis } from '@app/utils/redis';
import { redisKeys } from '@app/constants/redisKeys';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import {
  UserEmailPreferencesDTO,
  UserEmailPreferences,
  DEFAULT_EMAIL_DIGEST_FREQUENCY,
} from '../Email.types/EmailPreferences';

initializeFirebaseAdmin();

const logger = new Logger({ name: 'EmailPreferencesService' });

const COLLECTION_NAME = 'user_email_preferences';

export class EmailPreferencesService {
  private static db = getFirestore();
  /**
   * Get user email preferences
   * For users without preferences, returns defaults (opt-out approach)
   */
  static async getPreferences(
    userId: UserId
  ): Promise<{ type: 'success'; data: UserEmailPreferences } | { type: 'error'; data: null }> {
    try {
      const cached = await redis.get(redisKeys.user.emailPreferences(userId));

      if (cached) {
        return {
          type: 'success',
          data: cached as UserEmailPreferences,
        };
      }

      const doc = await this.db.collection(COLLECTION_NAME).doc(userId).get();

      if (!doc.exists) {
        // Return defaults for users without preferences (opt-out approach)
        // This way email digest is enabled by default for all users
        const now = Timestamp.now();
        const userEmailPreferencesDTO: UserEmailPreferencesDTO = {
          userId,
          frequency: DEFAULT_EMAIL_DIGEST_FREQUENCY,
          updatedAt: now,
          createdAt: now,
        };
        const userEmailPreferences: UserEmailPreferences =
          this.mapDTOToPreferences(userEmailPreferencesDTO);

        logger.info('No preferences found, returning defaults (opt-out)', { userEmailPreferences });

        await this.db.collection(COLLECTION_NAME).doc(userId).set(userEmailPreferencesDTO);
        await redis.set(redisKeys.user.emailPreferences(userId), userEmailPreferences, {
          ex: 604800,
        });

        return {
          type: 'success',
          data: userEmailPreferences,
        };
      }

      const dto = doc.data() as UserEmailPreferencesDTO;
      const userEmailPreferences = this.mapDTOToPreferences(dto);

      // Cache for 7 days - we update cache on every preference change anyway
      await redis.set(redisKeys.user.emailPreferences(userId), userEmailPreferences, {
        ex: 604800,
      });

      return {
        type: 'success',
        data: userEmailPreferences,
      };
    } catch (error) {
      logger.error('Failed to get email preferences', error);

      return {
        type: 'error',
        data: null,
      };
    }
  }

  /**
   * Create or update user email preferences
   */
  static async upsertPreferences(
    userId: UserId,
    preferences: Partial<UserEmailPreferences>
  ): Promise<void> {
    try {
      const now = Timestamp.now();

      const res = await this.getPreferences(userId);

      if (res.type === 'error') {
        throw new Error('Failed to get email preferences');
      }

      await this.db
        .collection(COLLECTION_NAME)
        .doc(userId)
        .set({ ...preferences, updatedAt: now }, { merge: true });

      const updatedPreferences: UserEmailPreferences = {
        ...res.data,
        ...preferences,
        updatedAt: now.toDate(),
      };

      redis.set(redisKeys.user.emailPreferences(userId), updatedPreferences, {
        ex: 604800,
      });
      logger.info('Email preferences updated:', {
        userId,
        frequency: updatedPreferences.frequency,
      });
    } catch (error) {
      logger.error('Failed to update email preferences:', error);
      throw error;
    }
  }

  /**
   * Update last sent timestamp
   */
  static async updateLastSent(userId: UserId): Promise<void> {
    try {
      const now = Timestamp.now();

      const res = await this.getPreferences(userId);

      if (res.type === 'error') {
        throw new Error('Failed to get email preferences');
      }

      const data: Partial<UserEmailPreferencesDTO> = {
        lastSentAt: now,
        updatedAt: now,
      };

      // Use set with merge to create document if it doesn't exist
      await this.db.collection(COLLECTION_NAME).doc(userId).set(data, { merge: true });

      const updatedPreferences: UserEmailPreferences = {
        ...res.data,
        lastSentAt: now.toDate(),
        updatedAt: now.toDate(),
      };

      redis.set(redisKeys.user.emailPreferences(userId), updatedPreferences, {
        ex: 604800,
      });

      logger.debug('Updated last sent timestamp', { userId });
    } catch (error) {
      logger.error('Failed to update last sent timestamp:', error);
    }
  }

  /**
   * Unsubscribe user from all emails
   */
  static async unsubscribe(userId: UserId): Promise<void> {
    try {
      const now = Timestamp.now();

      // Get existing preferences to preserve emailDigest settings
      const res = await this.getPreferences(userId);

      if (res.type === 'error') {
        throw new Error('Failed to get email preferences');
      }

      // Use set with merge to create document if it doesn't exist
      await this.db.collection(COLLECTION_NAME).doc(userId).set(
        {
          frequency: 'never',
          updatedAt: now,
        },
        { merge: true }
      );

      const updatedPreferences: UserEmailPreferences = {
        ...res.data,
        frequency: 'never',
        updatedAt: now.toDate(),
      };

      redis.set(redisKeys.user.emailPreferences(userId), updatedPreferences, {
        ex: 604800,
      });

      logger.info('User unsubscribed from emails:', { userId });
    } catch (error) {
      logger.error('Failed to unsubscribe user:', error);
      throw error;
    }
  }

  /**
   * Get all users who should receive email digest
   * Uses opt-out approach: returns all users except those who explicitly disabled it
   * Includes user email and name for sending emails
   * Optionally filters by workspaceId if provided
   */
  static async getUsersForEmailDigest(
    frequency: 'daily' | 'weekly',
    workspaceId?: WorkspaceId
  ): Promise<
    Array<
      UserEmailPreferences & {
        email: string;
        name: string;
      }
    >
  > {
    try {
      // Get all users from Firebase Auth (paginate through all users)
      const auth = getAuth();

      // Create a map of userId -> user data for quick lookup
      const userDataMap = new Map<string, { email: string; name: string }>();

      // Paginate through all users
      let pageToken: string | undefined;
      let totalUsersFetched = 0;

      do {
        // eslint-disable-next-line no-await-in-loop
        const listUsersResult = await auth.listUsers(1000, pageToken);

        listUsersResult.users.forEach((user) => {
          userDataMap.set(user.uid, {
            email: user.email || '',
            name: user.displayName || '',
          });
        });

        totalUsersFetched += listUsersResult.users.length;
        pageToken = listUsersResult.pageToken;
      } while (pageToken);

      logger.info('Fetched all users from Firebase Auth', {
        totalUsers: totalUsersFetched,
      });

      // If workspaceId is provided, get workspace members to filter by
      let workspaceMemberIds: Set<string> | undefined;
      if (workspaceId) {
        const members = await WorkspaceMemberService.getWorkspaceMembers(workspaceId);
        workspaceMemberIds = new Set(members.map((member) => member.userId));

        logger.info('Filtering email digest users by workspace', {
          workspaceId,
          memberCount: workspaceMemberIds.size,
        });
      }

      // Get users who opted out (frequency = 'never')
      const optedOutSnapshot = await this.db
        .collection(COLLECTION_NAME)
        .where('frequency', '==', 'never')
        .get();

      const optedOutUserIds = new Set(optedOutSnapshot.docs.map((doc) => doc.id));

      // Get all users with explicit preferences
      const allPreferencesSnapshot = await this.db.collection(COLLECTION_NAME).get();

      const usersWithPreferences = new Map<UserId, UserEmailPreferencesDTO>();
      allPreferencesSnapshot.docs.forEach((doc) => {
        usersWithPreferences.set(doc.id as UserId, doc.data() as UserEmailPreferencesDTO);
      });

      // Filter and build eligible users list
      const eligibleUsersPromises = Array.from(userDataMap.keys())
        .map((uid) => uid as UserId)
        .filter((userId) => {
          // If workspace is specified, only include members of that workspace
          if (workspaceMemberIds && !workspaceMemberIds.has(userId)) {
            return false;
          }

          // Always exclude opted-out users
          if (optedOutUserIds.has(userId)) {
            return false;
          }

          // Get user's frequency (use stored preference or default)
          const prefs = usersWithPreferences.get(userId);
          const userFrequency = prefs?.frequency || DEFAULT_EMAIL_DIGEST_FREQUENCY;

          // If specific frequency requested, only include matching users
          if (frequency && userFrequency !== frequency) {
            return false;
          }

          return true;
        })
        .map(async (userId) => {
          const userData = userDataMap.get(userId);
          if (!userData) {
            return null;
          }

          const prefs = usersWithPreferences.get(userId);
          const now = Timestamp.now().toDate();

          // Create preferences object (use stored prefs or defaults)
          const userPrefs: UserEmailPreferences = prefs
            ? this.mapDTOToPreferences(prefs)
            : {
                userId,
                frequency: DEFAULT_EMAIL_DIGEST_FREQUENCY,
                createdAt: now,
                updatedAt: now,
              };

          return {
            ...userPrefs,
            email: userData.email,
            name: userData.name,
          };
        });

      const eligibleUsersWithNulls = await Promise.all(eligibleUsersPromises);
      const eligibleUsers = eligibleUsersWithNulls.filter(
        (user): user is NonNullable<typeof user> => user !== null
      );

      logger.info('Got eligible users for email digest', {
        total: totalUsersFetched,
        optedOut: optedOutUserIds.size,
        eligible: eligibleUsers.length,
        frequency: frequency || 'weekly',
        workspaceId: workspaceId || 'all workspaces',
        default: DEFAULT_EMAIL_DIGEST_FREQUENCY,
      });

      return eligibleUsers;
    } catch (error) {
      logger.error('Failed to get users for email digest:', error);
      return [];
    }
  }

  /**
   * Map DTO to domain model
   */
  private static mapDTOToPreferences(dto: UserEmailPreferencesDTO): UserEmailPreferences {
    return {
      userId: dto.userId,
      frequency: dto.frequency,
      lastSentAt: dto.lastSentAt?.toDate(),
      createdAt: dto.createdAt.toDate(),
      updatedAt: dto.updatedAt.toDate(),
    };
  }
}
