import { Logger } from 'tslog';
import { NextApiRequest, NextApiResponse } from 'next';
import { ValidationError, object, string, boolean, number } from 'yup';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { sendAccessError } from '@app/utils/sendAccessError';
import { RedditService } from '@app/domains/Social/Social.service/Reddit';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { isFeatureEnabled, getFeatureDisabledResponse } from '@app/utils/features';
import { UserActivationService } from '@app/domains/User/User.service/UserActivationService';
import { isReplyableRedditUrl } from '@app/domains/Reply/Reply.utils/isReplyableRedditUrl';
import { WarmupScheduleService } from '@app/domains/WarmupSchedule/WarmupSchedule.services';
import { authorizeSocialPostRequest } from '@app/domains/Social/Social.utils/authorizeSocialPostRequest';

const logger = new Logger({
  name: 'reddit-post',
});

function getParentIdFromUrl(url: string) {
  try {
    // Regex to extract post and comment ID
    const regex = /comments\/([a-zA-Z0-9]+)(?:\/[^/]+\/([a-zA-Z0-9]+))?/;
    const match = url.match(regex);

    if (!match) return null;

    const postId = match[1]; // Extracts the post ID
    const commentId = match[2]; // Extracts the comment ID (if present)

    return commentId ? `t1_${commentId}` : `t3_${postId}`;
  } catch (error) {
    logger.error('Error extracting parentId from URL:', error);
    return null;
  }
}

export const redditPostSchema = object({
  content: string().required('Content is required'),
  replyToUrl: string()
    .required('Reddit URL is required')
    .url('Must be a valid URL')
    .test(
      'is-valid-reddit-url',
      'Must be a valid Reddit post or comment URL',
      isReplyableRedditUrl
    ),
  scheduleTime: number().optional(),
  projectId: string().required('Project ID is required'),
  workspaceId: string().required('Workspace ID is required'),
  platformUserId: string().required('Platform user ID is required'),
  __triggered__from__workflow__: boolean().optional(),
});

const redditService = new RedditService();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!isFeatureEnabled('redditIntegration')) {
    return res.status(503).json(getFeatureDisabledResponse('redditIntegration'));
  }

  if (req.method !== 'POST') {
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  try {
    const validatedBody = await redditPostSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    const {
      content,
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

    const parentId = getParentIdFromUrl(replyToUrl || '');

    if (!parentId) {
      return res.status(400).json({ error: 'Invalid reply URL' });
    }

    if (!__triggered__from__workflow__ && userId) {
      try {
        await UserActivationService.trackReplyPost(userId, {
          platformUserId,
          type: 'one_click',
          platform: 'reddit',
          contentLength: content.length,
          projectId: projectId as ProjectId,
          workspaceId: workspaceId as WorkspaceId,
        });
      } catch (activationError) {
        console.error('Failed to track post reply:', activationError);
      }
    }

    const postResult = await redditService.postComment({
      workspaceId: workspaceId as WorkspaceId,
      projectId: projectId as ProjectId,
      platformUserId,
      scheduleTime,
      parentId,
      content,
    });

    switch (postResult.type) {
      case 'success': {
        await WarmupScheduleService.setLastPostTime('reddit', platformUserId, scheduleTime);

        await sendServerProductAnalytics.flush();
        return res.status(200).json(postResult.data);
      }

      case 'error': {
        return res.status(500).json({ error: 'Failed to post reply. Please try again.' });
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
