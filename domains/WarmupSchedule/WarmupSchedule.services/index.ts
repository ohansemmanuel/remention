import { endOfDay } from 'date-fns';
import { firestore } from 'firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';

import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { assertNever } from '@app/utils/assertNever';

import { MAX_DAILY_AUTOMATION_POST_LIMIT } from '@app/constants/limits';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { SupportedDirectPostingSocialIntegration } from '@app/domains/Social/Social.types/SocialProvider';
import { DEFAULT_REDDIT_KARMA_GOAL } from '@app/domains/Automations/Automation.constants/defaultRedditKarma';

import {
  WarmupScheduleDTO,
  RedditWarmupScheduleDTO,
} from '../WarmupSchedule.types/WarmupScheduleDTO';
import { WarmupSchedule } from '../WarmupSchedule.types/WarmupSchedule';
import { WarmupVariant } from '../WarmupSchedule.types/WarmupVariant';

initializeFirebaseAdmin();

/**
 * NO = first quota
 * G = growth rate (1.09 = 9% growth per day)
 * CAP = maximum quota
 */
const REDDIT_DEFAULT_LIMITS = { N0: 2, G: 1.09, CAP: 30 };
const REDDIT_KARMA_BUILDER_LIMITS = { N0: 3, G: 1.09, CAP: 30 };

const WARMUP_SCHEDULE_LIMIT_CONFIG: Partial<
  Record<
    SupportedDirectPostingSocialIntegration,
    Partial<Record<WarmupVariant, { N0: number; G: number; CAP: number }>>
  >
> = {
  reddit: {
    default: REDDIT_DEFAULT_LIMITS,
    reddit_karma_builder: REDDIT_KARMA_BUILDER_LIMITS,
  },
};

function getWarmupLimits(platform: SupportedDirectPostingSocialIntegration, type: WarmupVariant) {
  const platformLimits = WARMUP_SCHEDULE_LIMIT_CONFIG[platform];

  if (!platformLimits) {
    throw new Error(`Warmup limits not configured for platform: ${platform}`);
  }

  const specificLimits = platformLimits[type];

  if (!specificLimits) {
    throw new Error(`Warmup limits not configured for type: ${type} on platform: ${platform}`);
  }

  return specificLimits;
}

export class WarmupScheduleService {
  private static db = firestore();
  private static collection = this.db.collection('warmup_schedules');

  static async clearWarmupScheduleCache(
    platformUserId: string,
    platform: SupportedDirectPostingSocialIntegration,
    warmupType: WarmupVariant
  ) {
    return redis.del(
      redisKeys.warmupSchedule.getWarmupSchedule(platformUserId, platform, warmupType)
    );
  }

  static getTargetWarmupDays(params: { platform: 'reddit'; startingKarma: number }) {
    switch (params.platform) {
      case 'reddit': {
        if (params.startingKarma > 10000) return 0; // veteran – no warm‑up
        if (params.startingKarma > 2000) return 5; // short
        if (params.startingKarma > 500) return 10; // medium

        return 30; // default
      }

      default: {
        return assertNever(params.platform);
      }
    }
  }

  static async createRedditWarmupSchedule(params: {
    platformUserId: string;
    startingKarma: number;
    warmupType: WarmupVariant;
    karmaGoal?: number;
  }): Promise<WarmupSchedule> {
    const now = Timestamp.now();
    const targetWarmupDays = this.getTargetWarmupDays({
      platform: 'reddit',
      startingKarma: params.startingKarma,
    });

    /**
     * NB: a warmup record always exists, even if the target warmup days is 0
     */
    let dto: RedditWarmupScheduleDTO;

    switch (params.warmupType) {
      case 'reddit_karma_builder': {
        if (!params.karmaGoal) {
          throw new Error('karmaGoal is required for reddit_karma_builder warmup type');
        }

        dto = {
          activeDays: 0,
          platform: 'reddit',
          createdAt: now,
          updatedAt: now,
          targetWarmupDays,
          karmaGoal: params.karmaGoal,
          warmupType: 'reddit_karma_builder',
          platformUserId: params.platformUserId,
          startingKarma: params.startingKarma,
        };
        break;
      }

      case 'default': {
        dto = {
          activeDays: 0,
          createdAt: now,
          updatedAt: now,
          targetWarmupDays,
          platform: 'reddit',
          warmupType: 'default',
          platformUserId: params.platformUserId,
          startingKarma: params.startingKarma,
        };
        break;
      }

      default: {
        assertNever(params.warmupType);
      }
    }

    const result = await wrapRedis(
      redisKeys.warmupSchedule.getWarmupSchedule(
        params.platformUserId,
        'reddit',
        params.warmupType
      ),
      async () => {
        await this.collection.add(dto);

        /**
         * Calculate and set initial warmup limit for today
         * This is relevant for async operations such as the reddit karma builder workflow that does NOT wait for execution of mention trigger workflow before rescheduling
         */
        const initialLimit = this.calculateDailyWarmupLimit(0, 'reddit', params.warmupType);

        const warmupLimitForTodayRedisKey = redisKeys.warmupSchedule.getWarmupLimitForToday(
          params.platformUserId,
          'reddit',
          params.warmupType
        );

        await redis.set(warmupLimitForTodayRedisKey, initialLimit, {
          ex: 60 * 60 * 24, // 24 hour expiry
        });

        return {
          type: 'success',
          data: this.mapDTO(dto),
        };
      }
    );

    return result.data;
  }

  static async getWarmupSchedule(params: {
    platformUserId: string;
    platform: SupportedDirectPostingSocialIntegration;
    warmupType: WarmupVariant;
  }): Promise<WarmupSchedule | null> {
    const result = await wrapRedis(
      redisKeys.warmupSchedule.getWarmupSchedule(
        params.platformUserId,
        params.platform,
        params.warmupType
      ),
      async () => {
        const querySnapshot = await this.collection
          .where('platformUserId', '==', params.platformUserId)
          .where('platform', '==', params.platform)
          .where('warmupType', '==', params.warmupType)
          .limit(1)
          .get();

        if (querySnapshot.empty) {
          return {
            type: 'not_found',
            data: null,
          } as const;
        }

        const doc = querySnapshot.docs[0];
        const dto = doc.data() as WarmupScheduleDTO;

        return {
          type: 'success',
          data: this.mapDTO(dto),
        };
      },
      { expireIn: 60 * 60 * 24, skipCacheIfEmpty: 'data' } // 24 hours
    );

    return result.data;
  }

  static async updateWarmupSchedule(params: {
    platformUserId: string;
    platform: SupportedDirectPostingSocialIntegration;
    warmupType: WarmupVariant;
    data: Omit<
      Partial<WarmupSchedule>,
      'createdAt' | 'updatedAt' | 'activeDays' | 'platform' | 'platformUserId' | 'warmupType'
    >;
  }) {
    const now = Timestamp.now();

    const querySnapshot = await this.collection
      .where('platformUserId', '==', params.platformUserId)
      .where('platform', '==', params.platform)
      .where('warmupType', '==', params.warmupType)
      .limit(1)
      .get();

    if (querySnapshot.empty) {
      return {
        type: 'not_found',
      } as const;
    }

    const doc = querySnapshot.docs[0];

    const updates = {
      ...params.data,
      updatedAt: now,
    };

    await Promise.all([
      this.collection.doc(doc.id).update(updates),
      this.clearWarmupScheduleCache(params.platformUserId, params.platform, params.warmupType),
    ]);

    /**
     * Sync reddit karma builder progress to default warmup if applicable
     */
    if (params.platform === 'reddit' && params.warmupType === 'reddit_karma_builder') {
      await this.syncRedditKarmaBuilderWarmupToDefault(params.platformUserId);
    }

    return { type: 'success' } as const;
  }

  /**
   * Syncs reddit karma builder warmup progress to default warmup schedule
   * If reddit karma builder has higher active days or is completed, update default accordingly
   */
  private static async syncRedditKarmaBuilderWarmupToDefault(platformUserId: string) {
    try {
      // Get both warmup schedules
      const [karmaBuilderSchedule, defaultSchedule] = await Promise.all([
        this.getWarmupSchedule({
          platformUserId,
          platform: 'reddit',
          warmupType: 'reddit_karma_builder',
        }),
        this.getWarmupSchedule({
          platformUserId,
          platform: 'reddit',
          warmupType: 'default',
        }),
      ]);

      if (!karmaBuilderSchedule || !defaultSchedule) {
        // If either schedule doesn't exist, no sync needed
        return;
      }

      const updateData: Partial<WarmupSchedule> = {};

      // Sync active days if karma builder has more
      const hasMoreKarmaBuilderActiveDays =
        karmaBuilderSchedule.activeDays > defaultSchedule.activeDays;

      if (hasMoreKarmaBuilderActiveDays) {
        updateData.activeDays = karmaBuilderSchedule.activeDays;
      }

      if (Object.keys(updateData).length > 0) {
        // Direct database update to avoid infinite recursion
        const querySnapshot = await this.collection
          .where('platformUserId', '==', platformUserId)
          .where('platform', '==', 'reddit')
          .where('warmupType', '==', 'default')
          .limit(1)
          .get();

        if (!querySnapshot.empty) {
          const doc = querySnapshot.docs[0];

          await Promise.all([
            this.collection.doc(doc.id).update({
              ...updateData,
              updatedAt: Timestamp.now(),
            }),

            this.clearWarmupScheduleCache(platformUserId, 'reddit', 'default'),
          ]);
        }
      }
    } catch (error) {
      console.error(
        `Failed to sync reddit karma builder to default warmup for ${platformUserId}:`,
        error
      );
    }
  }

  static calculateDailyWarmupLimit(
    activeDays: number,
    platform: SupportedDirectPostingSocialIntegration,
    warmupType: WarmupVariant
  ) {
    const { N0, G, CAP } = getWarmupLimits(platform, warmupType);
    const result = Math.min(Math.floor(N0 * G ** activeDays), CAP);

    return result;
  }

  /**
   * Consume a warmup token and get the status of the warmup schedule.
   * Ideally, this should be called whenever a user wants to post.
   * @param platform - the platform
   * @param platformUserId - the platform user id
   * @param warmupType - the warmup type
   */
  static async consumeWarmupSchedule(
    platform: SupportedDirectPostingSocialIntegration,
    platformUserId: string,
    warmupType: WarmupVariant
  ) {
    let warmupSchedule = await WarmupScheduleService.getWarmupSchedule({
      platformUserId,
      platform,
      warmupType,
    });

    if (!warmupSchedule) {
      switch (platform) {
        case 'reddit':
          warmupSchedule = await WarmupScheduleService.createRedditWarmupSchedule({
            platformUserId,
            /**
             * For ease simply begin with 0 karma for full default warmup
             */
            startingKarma: 0,
            warmupType,
            ...(warmupType === 'reddit_karma_builder'
              ? { karmaGoal: DEFAULT_REDDIT_KARMA_GOAL }
              : {}),
          });
          break;

        case 'x':
          // X platform does not use warmup schedules (yet)
          throw new Error(
            'X platform does not use warmup schedules. Use direct scheduling instead.'
          );

        case 'bsky':
          // Bluesky platform does not use warmup schedules (yet)
          throw new Error(
            'Bluesky platform does not use warmup schedules. Use direct scheduling instead.'
          );

        default:
          return assertNever(platform);
      }
    }

    const { activeDays, targetWarmupDays } = warmupSchedule;
    const warmupComplete = activeDays >= targetWarmupDays;

    /**
     * Check if the limit is already set (cached) for today
     */
    const warmupLimitForTodayRedisKey = redisKeys.warmupSchedule.getWarmupLimitForToday(
      platformUserId,
      platform,
      warmupType
    );

    const activeDayIncrementedMarkerKey = `${warmupLimitForTodayRedisKey}:activeDayIncrementedMarker`;

    // Attempt to get today's limit first.
    let currentWarmupLimitForToday = await redis.get<number | null>(warmupLimitForTodayRedisKey);

    if (currentWarmupLimitForToday === null) {
      /**
       * Limit not set or expired, calculate it.
       * e.g., this could be the first post of the day
       */
      const calculatedNewLimit = warmupComplete
        ? MAX_DAILY_AUTOMATION_POST_LIMIT
        : this.calculateDailyWarmupLimit(activeDays, platform, warmupType);

      // Try to set it atomically. Only one process should succeed.
      const setSucceeded = await redis.set(
        warmupLimitForTodayRedisKey,
        calculatedNewLimit,
        { ex: 60 * 60 * 24, nx: true } // Set if Not eXists, with 24h expiry
      );

      if (setSucceeded) {
        currentWarmupLimitForToday = calculatedNewLimit; // This instance set it.
      } else {
        /**
         * Another instance set it between our GET and SET NX.
         * We need to get the value that was actually set by the other instance.
         */
        currentWarmupLimitForToday = await redis.get<number | null>(warmupLimitForTodayRedisKey);

        if (currentWarmupLimitForToday === null) {
          // Key exists but GET returns null - likely expired between SET NX and GET. Edge case that should not happen
          throw new Error(
            `Inconsistent state: Daily warmup limit key ${warmupLimitForTodayRedisKey} was expected to be set but was not found after a concurrent set operation.`
          );
        }
      }
    }

    // Consume one token from limit
    const tokensLeft = await redis.decr(warmupLimitForTodayRedisKey);

    if (tokensLeft >= 0) {
      /**
       * Increment active days if tokens remain.
       *
       * NB: we set a marker to indicate that the active days have been incremented today.
       *
       * This is used to prevent multiple concurrent calls from incrementing active days multiple times.
       */
      const incrementMarkerSet = await redis.set(activeDayIncrementedMarkerKey, '1', {
        ex: 60 * 60 * 24,
        nx: true,
      });

      if (incrementMarkerSet) {
        const updateActiveDaysResult = await this.updateWarmupScheduleActiveDays({
          platformUserId,
          platform,
          increment: 1,
          warmupType,
        });

        switch (updateActiveDaysResult.type) {
          case 'not_found': {
            // rollback limit
            await Promise.all([
              redis.incr(warmupLimitForTodayRedisKey),
              redis.del(activeDayIncrementedMarkerKey),
            ]);

            throw new Error(
              `Warmup schedule not found for ${platformUserId} on ${platform} with warmup type ${warmupType} during activeDays increment.`
            );
          }

          case 'success': {
            break;
          }

          default: {
            assertNever(updateActiveDaysResult);
          }
        }
      }

      const nextPostTime = await this.getNextPostTime(platform, platformUserId, warmupType);

      return { status: 'within_limits', tokensLeft, nextPostTime } as const;
    }

    // rollback and deny - increase after initial consumption
    await redis.incr(warmupLimitForTodayRedisKey);

    return { status: 'exceeded_limits', tokensLeft: tokensLeft + 1 } as const;
  }

  static async updateWarmupScheduleActiveDays(params: {
    platformUserId: string;
    platform: SupportedDirectPostingSocialIntegration;
    increment: number;
    warmupType: WarmupVariant;
  }) {
    const querySnapshot = await this.collection
      .where('platformUserId', '==', params.platformUserId)
      .where('platform', '==', params.platform)
      .where('warmupType', '==', params.warmupType)
      .limit(1)
      .get();

    if (querySnapshot.empty) {
      return { type: 'not_found' } as const;
    }

    const doc = querySnapshot.docs[0];

    const updates = {
      activeDays: FieldValue.increment(params.increment),
      updatedAt: Timestamp.now(),
    };

    await Promise.all([
      this.collection.doc(doc.id).update(updates),
      this.clearWarmupScheduleCache(params.platformUserId, params.platform, params.warmupType),
    ]);

    /**
     * Sync reddit karma builder progress to default warmup if applicable
     */
    if (params.platform === 'reddit' && params.warmupType === 'reddit_karma_builder') {
      await this.syncRedditKarmaBuilderWarmupToDefault(params.platformUserId);
    }

    return { type: 'success' } as const;
  }

  /**
   * Calculate the next time a user can post based on their daily limit and last post time
   * @param platform - the social platform
   * @param platformUserId - the platform user id
   * @returns unix timestamp (in seconds) when the next post can be made
   */
  static async getNextPostTime(
    platform: SupportedDirectPostingSocialIntegration,
    platformUserId: string,
    warmupType: WarmupVariant
  ): Promise<number> {
    const now = Math.floor(Date.now() / 1000);

    const lastPostTimeKey = redisKeys.social.lastPostTime(platform, platformUserId);
    const lastPostTime = await redis.get<number | null>(lastPostTimeKey);

    if (!lastPostTime) {
      /**
       * If no record of a last post (e.g., first post ever, or first post after a long time
       * where redis key might have expired), the user can post immediately.
       */
      return now;
    }

    switch (warmupType) {
      case 'reddit_karma_builder': {
        /**
         * Reddit karma builder warmup type
         * prioritises quicker post times to
         * optimise for newly detected posts
         */
        const MINIMUM_INTERVAL_SECONDS = 5 * 60; // 5 minutes

        const jitterFactor = 1 + (Math.random() * 0.3 - 0.15); // a +/- 15% jitter
        const intervalWithJitter = Math.floor(MINIMUM_INTERVAL_SECONDS * jitterFactor);

        return Math.max(now, lastPostTime + intervalWithJitter);
      }

      case 'default': {
        /**
         * Default warmup looks ahead based on
         * total available tokens for the day.
         */
        const availableTokens = await redis.get<number | null>(
          redisKeys.warmupSchedule.getWarmupLimitForToday(platformUserId, platform, warmupType)
        );

        if (availableTokens == null) {
          throw new Error(
            `Warmup limit not set for ${platformUserId}, ${platform}, ${warmupType}. Call consumeWarmupSchedule first.`
          );
        }

        /**
         * NB: the last post will have availableTokens = 0
         * since we always consume one token before invoking getNextPostTime
         */
        if (availableTokens < 0) {
          throw new Error(
            'Do not invoke getNextPostTime if the warmup limit is already exceeded as specified in consumeWarmupSchedule'
          );
        }

        /**
         * Calculate time distribution based on remaining tokens and time left in day
         */
        const endOfDayDate = endOfDay(new Date());
        const secondsUntilEndOfDay = Math.floor(endOfDayDate.getTime() / 1000) - now;

        const timeRemainingToday = Math.max(0, secondsUntilEndOfDay);

        // Base interval between posts (in seconds)
        const baseInterval = Math.max(
          timeRemainingToday / (availableTokens + 1), // +1 to account for this post
          60 * 5 // Minimum 5 minute interval
        );

        // Apply 15% jitter
        const jitterFactor = 1 + (Math.random() * 0.3 - 0.15); // Random between 0.85 and 1.15
        const nextInterval = Math.floor(baseInterval * jitterFactor);

        return Math.max(lastPostTime + nextInterval, now);
      }

      default: {
        return assertNever(warmupType);
      }
    }
  }

  /**
   * Set the last post time (unix timestamp) for a platform user
   * @param platform - the platform
   * @param platformUserId - the platform user id
   * @param scheduleTime - the schedule time (unix timestamp)
   */
  static async setLastPostTime(
    platform: SupportedDirectPostingSocialIntegration,
    platformUserId: string,
    scheduleTime?: number
  ) {
    const now = Math.floor(Date.now() / 1000);
    const key = redisKeys.social.lastPostTime(platform, platformUserId);

    // Check if the key already exists
    const exists = await redis.exists(key);

    if (exists) {
      // Key exists, update value without changing expiry
      await redis.set(key, scheduleTime || now, { keepTtl: true });
    } else {
      // First time setting the key, set with 24-hour expiry
      await redis.set(key, scheduleTime || now, { ex: 86400 }); // 24 hours
    }
  }

  /**
   * Check the remaining tokens for a platform user
   * @param platform - the platform
   * @param platformUserId - the platform user id
   * @returns the remaining tokens
   */
  static async checkRemainingTokens(
    platform: SupportedDirectPostingSocialIntegration,
    platformUserId: string,
    warmupType: WarmupVariant
  ) {
    const tokensLeft = await redis.get<number | null>(
      redisKeys.warmupSchedule.getWarmupLimitForToday(platformUserId, platform, warmupType)
    );

    if (tokensLeft === null) {
      return { status: 'tokens_not_set' } as const;
    }

    if (tokensLeft <= 0) {
      return { status: 'no_tokens_remaining' } as const;
    }

    return { status: 'tokens_remaining', tokensLeft: Number(tokensLeft) } as const;
  }

  static mapDTO(dto: WarmupScheduleDTO): WarmupSchedule {
    return {
      ...dto,
      createdAt: dto.createdAt.toMillis(),
      updatedAt: dto.updatedAt.toMillis(),
    };
  }
}
