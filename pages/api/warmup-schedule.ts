import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';
import { object, string, number, ValidationError } from 'yup';

import { responseTypes } from '@app/constants/server';
import { assertNever } from '@app/utils/assertNever';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { MAX_DAILY_AUTOMATION_POST_LIMIT } from '@app/constants/limits';
import { SocialTokenService } from '@app/domains/Social/Social.service';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WarmupScheduleService } from '@app/domains/WarmupSchedule/WarmupSchedule.services';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { SupportedDirectPostingSocialIntegration } from '@app/domains/Social/Social.types/SocialProvider';

const log = new Logger({ name: 'warmup-schedule-api' });

const getWarmupScheduleSchema = object({
  platformUserId: string().required('Platform user ID is required'),
  platform: string()
    .oneOf(['reddit']) // Extend as needed
    .required('Platform is required'),
  warmupType: string().oneOf(['default', 'reddit_karma_builder']).optional().default('default'),
});

const updateKarmaGoalSchema = object({
  platformUserId: string().required('Platform user ID is required'),
  platform: string().oneOf(['reddit']).required('Platform is required'),
  warmupType: string()
    .oneOf(['reddit_karma_builder'])
    .required('Warmup type is required for karma goal updates'),
  karmaGoal: number().min(1, 'Karma goal must be at least 1').required('Karma goal is required'),
});

const updateTargetWarmupDaysSchema = object({
  platformUserId: string().required('Platform user ID is required'),
  platform: string().oneOf(['reddit']).required('Platform is required'),
  warmupType: string()
    .oneOf(['default', 'reddit_karma_builder'])
    .required('Warmup type is required'),
  targetWarmupDays: number()
    .min(1, 'Target warmup days must be at least 1')
    .required('Target warmup days is required'),
});

/**
 * Warmup schedules are keyed by the social account, not by workspace. A user can
 * read or change one only when a workspace they belong to has connected that account.
 */
const canAccessSocialAccount = async ({
  userId,
  platform,
  platformUserId,
}: {
  userId: UserId;
  platform: string;
  platformUserId: string;
}) => {
  const memberships = await WorkspaceMemberService.getWorkspaceMemberships(userId);
  const workspaceTokens = await Promise.all(
    memberships.map(({ workspaceId }) => SocialTokenService.getAllWorkspaceTokens(workspaceId))
  );

  return workspaceTokens
    .flat()
    .some((token) => token.platform === platform && token.platformUserId === platformUserId);
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user?.id) {
    return res.status(401).json({
      type: responseTypes.UNAUTHORIZED,
      message: 'Unauthorized',
    });
  }

  const userId = user.id as UserId;

  if (req.method === 'GET') {
    try {
      const { platformUserId, platform, warmupType } = await getWarmupScheduleSchema.validate(
        req.query
      );

      if (!(await canAccessSocialAccount({ userId, platform, platformUserId }))) {
        return sendAccessError(res, { type: 'forbidden' });
      }

      const warmupSchedule = await WarmupScheduleService.getWarmupSchedule({
        warmupType,
        platformUserId,
        platform: platform as SupportedDirectPostingSocialIntegration,
      });

      if (!warmupSchedule) {
        /**
         * If the warmup schedule is not found, we return a 200 status code with a null data
         * This is because older connected accounts may not have a warmup schedule
         * and we don't want to break the API for them
         */
        return res.status(200).json({
          type: responseTypes.SUCCESS,
          data: null,
        });
      }

      const days = warmupSchedule.targetWarmupDays;
      const actualPostSchedule = new Array(days)
        .fill(true)
        .map((_, index) =>
          WarmupScheduleService.calculateDailyWarmupLimit(index, platform, warmupType)
        );

      // Get today's quota information
      const remainingTokensResult = await WarmupScheduleService.checkRemainingTokens(
        platform as SupportedDirectPostingSocialIntegration,
        platformUserId,
        warmupType
      );

      // Calculate today's daily limit based on current active days
      const { activeDays, targetWarmupDays } = warmupSchedule;
      const warmupComplete = activeDays >= targetWarmupDays;

      const todaysDailyLimit = warmupComplete
        ? MAX_DAILY_AUTOMATION_POST_LIMIT
        : WarmupScheduleService.calculateDailyWarmupLimit(activeDays, platform, warmupType);

      // Determine quota status and remaining posts
      let todaysQuota: {
        status: 'not_started' | 'available' | 'exhausted';
        remaining: number;
        total: number;
        used: number;
      };

      switch (remainingTokensResult.status) {
        case 'tokens_not_set':
          // User hasn't posted today yet
          todaysQuota = {
            status: 'not_started',
            remaining: todaysDailyLimit,
            total: todaysDailyLimit,
            used: 0,
          };
          break;

        case 'no_tokens_remaining':
          // User has exhausted today's quota
          todaysQuota = {
            status: 'exhausted',
            remaining: 0,
            total: todaysDailyLimit,
            used: todaysDailyLimit,
          };
          break;

        case 'tokens_remaining':
          // User has some tokens left
          todaysQuota = {
            status: 'available',
            remaining: remainingTokensResult.tokensLeft,
            total: todaysDailyLimit,
            used: todaysDailyLimit - remainingTokensResult.tokensLeft,
          };
          break;
      }

      return res.status(200).json({
        type: responseTypes.SUCCESS,
        data: {
          ...warmupSchedule,
          todaysQuota,
          postSchedule: actualPostSchedule,
        },
      });
    } catch (error) {
      if (error instanceof ValidationError) {
        return res.status(400).json({
          type: responseTypes.BAD_REQUEST,
          message: error.message,
        });
      }
      log.error('Error fetching warmup schedule:', error);

      return res.status(500).json({
        type: responseTypes.INTERNAL_ERROR,
        message: 'Internal server error',
      });
    }
  }

  if (req.method === 'PATCH') {
    try {
      if ('karmaGoal' in req.body) {
        const validatedBody = await updateKarmaGoalSchema.validate(req.body);

        const { platformUserId, platform, warmupType, karmaGoal } = validatedBody;

        if (!(await canAccessSocialAccount({ userId, platform, platformUserId }))) {
          return sendAccessError(res, { type: 'forbidden' });
        }

        const result = await WarmupScheduleService.updateWarmupSchedule({
          platformUserId,
          platform: platform as SupportedDirectPostingSocialIntegration,
          warmupType,
          data: { karmaGoal },
        });

        switch (result.type) {
          case 'not_found':
            return res.status(404).json({
              type: responseTypes.NOT_FOUND,
              message: 'Warmup schedule not found',
            });

          case 'success':
            log.info('Updated karma goal for warmup schedule', {
              platformUserId,
              platform,
              warmupType,
              karmaGoal,
            });

            return res.status(200).json({
              type: responseTypes.SUCCESS,
              message: 'Karma goal updated successfully',
            });

          default:
            assertNever(result);
        }
      } else if ('targetWarmupDays' in req.body) {
        const validatedBody = await updateTargetWarmupDaysSchema.validate(req.body);

        const { platformUserId, platform, warmupType, targetWarmupDays } = validatedBody;

        if (!(await canAccessSocialAccount({ userId, platform, platformUserId }))) {
          return sendAccessError(res, { type: 'forbidden' });
        }

        const result = await WarmupScheduleService.updateWarmupSchedule({
          platformUserId,
          platform: platform as SupportedDirectPostingSocialIntegration,
          warmupType,
          data: { targetWarmupDays },
        });

        switch (result.type) {
          case 'not_found':
            return res.status(404).json({
              type: responseTypes.NOT_FOUND,
              message: 'Warmup schedule not found',
            });
          case 'success':
            log.info('Updated target warmup days for warmup schedule', {
              platformUserId,
              platform,
              warmupType,
              targetWarmupDays,
            });

            return res.status(200).json({
              type: responseTypes.SUCCESS,
              message: 'Target warmup days updated successfully',
            });

          default:
            assertNever(result);
        }
      } else {
        return res.status(400).json({
          type: responseTypes.BAD_REQUEST,
          message: 'Either karmaGoal or targetWarmupDays must be provided',
        });
      }
    } catch (error) {
      if (error instanceof ValidationError) {
        return res.status(400).json({
          type: responseTypes.BAD_REQUEST,
          message: error.message,
        });
      }

      log.error('Error updating karma goal:', error);

      return res.status(500).json({
        type: responseTypes.INTERNAL_ERROR,
        message: 'Internal server error',
      });
    }
  }

  return res.status(405).json({
    type: responseTypes.UNSUPPORTED_METHOD,
    message: 'Method not allowed',
  });
}
