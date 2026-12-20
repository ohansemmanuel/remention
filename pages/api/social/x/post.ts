import { Logger } from 'tslog';
import { NextApiRequest, NextApiResponse } from 'next';
import { ValidationError, object, string, boolean, number } from 'yup';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { sendAccessError } from '@app/utils/sendAccessError';
import { XService } from '@app/domains/Social/Social.service/X';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { isFeatureEnabled, getFeatureDisabledResponse } from '@app/utils/features';
import { UserActivationService } from '@app/domains/User/User.service/UserActivationService';
import { authorizeSocialPostRequest } from '@app/domains/Social/Social.utils/authorizeSocialPostRequest';

const logger = new Logger({
  name: 'x-post',
});

function getTweetIdFromUrl(url: string) {
  try {
    const regex = /(?:twitter\.com|x\.com)\/\w+\/status\/(\d+)/;
    const match = url.match(regex);
    return match ? match[1] : null;
  } catch (error) {
    logger.error('Error extracting tweet ID from URL:', error);
    return null;
  }
}

export const xPostSchema = object({
  content: string().required('Content is required'),
  replyToUrl: string()
    .required('Tweet URL is required')
    .url('Must be a valid URL')
    .matches(/(?:twitter\.com|x\.com)\/\w+\/status\/\d+/, 'Must be a valid Twitter/X post URL'),
  scheduleTime: number().optional(),
  projectId: string().required('Project ID is required'),
  workspaceId: string().required('Workspace ID is required'),
  platformUserId: string().required('Platform user ID is required'),
  __triggered__from__workflow__: boolean().optional(),
  testRun: boolean().optional(),
});

const xService = new XService();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!isFeatureEnabled('xIntegration')) {
    return res.status(503).json(getFeatureDisabledResponse('xIntegration'));
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  try {
    const validatedBody = await xPostSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    const {
      content,
      testRun,
      projectId,
      replyToUrl,
      workspaceId,
      scheduleTime,
      platformUserId,
      __triggered__from__workflow__,
    } = validatedBody;

    const auth = await authorizeSocialPostRequest({
      req,
      res,
      projectId: projectId as ProjectId,
      workspaceId: workspaceId as WorkspaceId,
      triggeredFromWorkflow: __triggered__from__workflow__,
    });

    if (auth.type === 'unauthorized') {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    if (auth.type === 'not_found' || auth.type === 'forbidden') {
      return sendAccessError(res, auth);
    }

    const userId = auth.type === 'user' ? auth.userId : null;

    const replyToTweetId = getTweetIdFromUrl(replyToUrl || '');

    if (!replyToTweetId) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Invalid tweet URL',
      });
    }

    if (!__triggered__from__workflow__ && userId) {
      try {
        await UserActivationService.trackReplyPost(userId, {
          platformUserId,
          platform: 'x',
          type: 'one_click',
          contentLength: content.length,
          projectId: projectId as ProjectId,
          workspaceId: workspaceId as WorkspaceId,
        });
      } catch (activationError) {
        logger.error('Failed to track post reply:', activationError);
      }
    }

    /**
     * Handle test runs at API level - no workflow calls
     */
    if (testRun) {
      logger.info('Test run - skipping workflow and returning success', {
        platformUserId,
        contentLength: content.length,
        replyToTweetId,
      });

      return res.status(200).json({
        content,
        tweetId: 'test-tweet-id',
        success: true,
      });
    }

    const postResult = await xService.queueReply({
      workspaceId: workspaceId as WorkspaceId,
      projectId: projectId as ProjectId,
      platformUserId,
      scheduleTime,
      replyToTweetId,
      content,
    });

    switch (postResult.type) {
      case 'success': {
        await sendServerProductAnalytics.flush();
        return res.status(200).json(postResult.data);
      }

      case 'error': {
        return res.status(500).json({
          type: responseTypes.INTERNAL_ERROR,
          message: 'Failed to post reply. Please try again.',
        });
      }

      default: {
        return assertNever(postResult);
      }
    }
  } catch (error) {
    if (error instanceof ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.message,
      });
    }

    logger.error(error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to post reply',
    });
  }
}
