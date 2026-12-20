import { Logger } from 'tslog';
import { Redis } from '@upstash/redis';
import { parallel } from 'radash';

import { redis, redisDev } from '@app/utils/redis';
import { redisKeys } from '@app/constants/redisKeys';
import { MAX_DAILY_AUTOMATION_POST_LIMIT } from '@app/constants/limits';

import { SupportedDirectPostingSocialIntegration } from '../Social.types/SocialProvider';

const log = new Logger({ name: 'AutomationDailyPostLimitService' });

export class AutomationDailyPostLimitService {
  private static getRedisClient(isTestRun?: boolean): Redis {
    return isTestRun ? redisDev : redis;
  }

  /**
   * Check if the automation's daily post limit has been reached
   * @param platform - the social platform
   * @param platformUserId - the platform user id
   * @param dailyLimit - the daily post limit for this automation
   * @param automationId - the automation id
   * @returns object indicating if limit is reached and remaining posts
   */
  static async checkAutomationDailyPostLimit(params: {
    dailyLimit: number;
    isTestRun: boolean;
    automationId: string;
    platformUserId: string;
    platform: SupportedDirectPostingSocialIntegration;
  }): Promise<{
    limitReached: boolean;
    postsToday: number;
    remainingPosts: number;
  }> {
    const {
      platform,
      isTestRun,
      automationId,
      platformUserId,
      dailyLimit = MAX_DAILY_AUTOMATION_POST_LIMIT,
    } = params;

    if (dailyLimit <= 0) {
      return {
        limitReached: false,
        postsToday: 0,
        remainingPosts: 0,
      };
    }

    const redisClient = this.getRedisClient(isTestRun);

    const limitKey = redisKeys.social.automationDailyPostLimit({
      automationId,
      platform,
      platformUserId,
    });

    const postsToday = (await redisClient.get<number>(limitKey)) || 0;

    const remainingPosts = Math.max(0, dailyLimit - postsToday);
    const limitReached = postsToday >= dailyLimit;

    log.info('Automation daily post limit check', {
      platform,
      platformUserId,
      automationId,
      dailyLimit,
      postsToday,
      remainingPosts,
      limitReached,
    });

    return {
      limitReached,
      postsToday,
      remainingPosts,
    };
  }

  /**
   * Consume one post from the automation's daily limit
   * @param platform - the social platform
   * @param platformUserId - the platform user id
   * @param dailyLimit - the daily post limit for this automation
   * @param automationId - the automation id
   * @returns object indicating if the post was allowed or if limit was exceeded
   */
  static async consumeAutomationDailyPostLimit(params: {
    dailyLimit: number;
    automationId: string;
    platformUserId: string;
    platform: SupportedDirectPostingSocialIntegration;
    isTestRun: boolean;
  }): Promise<{
    allowed: boolean;
    postsToday: number;
    remainingPosts: number;
  }> {
    const {
      platform,
      automationId,
      platformUserId,
      isTestRun = false,
      dailyLimit = MAX_DAILY_AUTOMATION_POST_LIMIT,
    } = params;

    if (dailyLimit <= 0) {
      // No limit set, disallow posting
      return {
        allowed: false,
        postsToday: 0,
        remainingPosts: 0,
      };
    }

    const redisClient = this.getRedisClient(isTestRun);

    const limitKey = redisKeys.social.automationDailyPostLimit({
      platform,
      automationId,
      platformUserId,
    });

    /**
     * INCR-first pattern: atomically increment, then check whether we exceeded
     * the limit. If over, DECR back to release the slot.
     *
     * The old GET → check → INCR was not atomic: in a burst of N concurrent
     * automation workflows all N could read the same count, pass the check,
     * and INCR — overshooting the limit. Then ALL subsequent calls would be
     * blocked for the rest of the day (count stuck above limit).
     *
     * INCR is atomic in Redis, so exactly one caller gets each slot number.
     */
    const newCount = await redisClient.incr(limitKey);

    if (newCount === 1) {
      await redisClient.expire(limitKey, 24 * 60 * 60);
    }

    if (newCount > dailyLimit) {
      await redisClient.decr(limitKey);

      log.warn('Automation daily post limit exceeded', {
        platform,
        platformUserId,
        automationId,
        dailyLimit,
        postsToday: newCount - 1,
      });

      return {
        allowed: false,
        postsToday: newCount - 1,
        remainingPosts: 0,
      };
    }

    const remainingPosts = Math.max(0, dailyLimit - newCount);

    log.info('Automation daily post limit consumed', {
      limitKey,
      dailyLimit,
      newCount,
      remainingPosts,
    });

    return {
      allowed: true,
      postsToday: newCount,
      remainingPosts,
    };
  }

  /**
   * Check if any post reply nodes have reached their automation daily limits
   * @param postReplyNodes - array of post reply node objects with platform, connectedAccountId, and dailyPostLimit
   * @param automationId - the automation id
   * @returns object with individual results by node ID and overall boolean
   */
  static async checkAnyAutomationDailyPostLimitReached(params: {
    postReplyNodes: Array<{
      id: string;
      data: {
        platform: SupportedDirectPostingSocialIntegration | null;
        connectedAccountId: string | null;
        dailyPostLimit?: number;
      };
    }>;
    isTestRun: boolean;
    automationId: string;
  }): Promise<{
    limitReached: boolean;
    results: Record<
      string,
      {
        limitReached: boolean;
        postsToday: number;
        remainingPosts: number;
      }
    >;
  }> {
    const { postReplyNodes, isTestRun, automationId } = params;

    /**
     * Remove invalid nodes
     */
    const validNodes = postReplyNodes.filter((node) => {
      const { platform, connectedAccountId, dailyPostLimit } = node.data;
      return connectedAccountId && platform && dailyPostLimit && dailyPostLimit > 0;
    });

    if (validNodes.length === 0) {
      return {
        limitReached: false,
        results: {},
      };
    }

    /**
     * Run async checks in parallel
     */
    const nodeResults = await parallel(4, validNodes, async (node) => {
      const { platform, connectedAccountId, dailyPostLimit } = node.data;

      const limitCheck = await this.checkAutomationDailyPostLimit({
        platform: platform as SupportedDirectPostingSocialIntegration,
        isTestRun,
        automationId,
        dailyLimit: dailyPostLimit as number,
        platformUserId: connectedAccountId as string,
      });

      if (limitCheck.limitReached) {
        log.info('Automation daily post limit reached for node', {
          nodeId: node.id,
          platform,
          connectedAccountId,
          automationId,
          dailyLimit: dailyPostLimit,
          postsToday: limitCheck.postsToday,
        });
      }

      return {
        nodeId: node.id,
        ...limitCheck,
      };
    });

    /**
     * Convert array to Record for easy lookups
     */
    const results: Record<
      string,
      {
        limitReached: boolean;
        postsToday: number;
        remainingPosts: number;
      }
    > = {};

    nodeResults.forEach((result) => {
      results[result.nodeId] = {
        limitReached: result.limitReached,
        postsToday: result.postsToday,
        remainingPosts: result.remainingPosts,
      };
    });

    /**
     * Return true if any node reached its limit
     */
    const limitReached = nodeResults.some((result) => result.limitReached);

    return {
      limitReached,
      results,
    };
  }

  /**
   * Reset the automation daily post count (primarily for testing)
   * @param platform - the social platform
   * @param platformUserId - the platform user id
   * @param automationId - the automation id
   */
  static async resetAutomationDailyPostCount(
    platform: SupportedDirectPostingSocialIntegration,
    platformUserId: string,
    automationId: string
  ): Promise<void> {
    const limitKey = redisKeys.social.automationDailyPostLimit({
      automationId,
      platform,
      platformUserId,
    });

    await redis.del(limitKey);

    log.info('Automation daily post count reset', {
      platform,
      platformUserId,
      automationId,
    });
  }
}
