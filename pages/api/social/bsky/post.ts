import { Logger } from 'tslog';
import { NextApiRequest, NextApiResponse } from 'next';
import { ValidationError, object, string, number } from 'yup';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { sendAccessError } from '@app/utils/sendAccessError';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { BlueskyService } from '@app/domains/Social/Social.service/Bluesky';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { UserActivationService } from '@app/domains/User/User.service/UserActivationService';
import { authorizeSocialPostRequest } from '@app/domains/Social/Social.utils/authorizeSocialPostRequest';

const logger = new Logger({
  name: 'bluesky-post',
});

function validateBlueskyUrl(url: string) {
  try {
    // Bluesky URLs are like: https://bsky.app/profile/handle/post/3jux...
    const regex = /bsky\.app\/profile\/[^/]+\/post\/([^/?]+)/;
    const match = url.match(regex);
    return match !== null;
  } catch (error) {
    logger.error('Error validating Bluesky URL:', error);
    return false;
  }
}

const blueskyPostSchema = object({
  content: string().required('Content is required'),
  projectId: string().required('Project ID is required'),
  workspaceId: string().required('Workspace ID is required'),
  platformUserId: string().required('Platform user ID is required'),
  replyToUrl: string()
    .required('Bluesky URL is required')
    .url('Must be a valid URL')
    .matches(/bsky\.app\/profile\/[^/]+\/post\/[^/?]+/, 'Must be a valid Bluesky post URL'),
  scheduleTime: number().optional(),
});

const blueskyService = new BlueskyService();

export default async function handler(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
    return;
  }

  try {
    const validatedBody = await blueskyPostSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    const { content, projectId, workspaceId, platformUserId, replyToUrl, scheduleTime } =
      validatedBody;

    const auth = await authorizeSocialPostRequest({
      req,
      res,
      projectId: projectId as ProjectId,
      workspaceId: workspaceId as WorkspaceId,
    });

    if (auth.type === 'unauthorized' || auth.type === 'internal') {
      res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
      return;
    }

    if (auth.type === 'not_found' || auth.type === 'forbidden') {
      sendAccessError(res, auth);
      return;
    }

    const { userId } = auth;

    if (!validateBlueskyUrl(replyToUrl)) {
      res.status(400).json({ error: 'Invalid Bluesky post URL' });
      return;
    }

    try {
      await UserActivationService.trackReplyPost(userId, {
        platformUserId,
        platform: 'bsky',
        type: 'one_click',
        contentLength: content.length,
        projectId: projectId as ProjectId,
        workspaceId: workspaceId as WorkspaceId,
      });
    } catch (activationError) {
      logger.error('Failed to track post reply:', activationError);
    }

    logger.info('Attempting to post Bluesky reply', {
      platformUserId,
      replyToUrl,
      contentLength: content.length,
    });

    // Queue to QStash workflow
    const postResult = await blueskyService.queueReply({
      workspaceId: workspaceId as WorkspaceId,
      projectId: projectId as ProjectId,
      platformUserId,
      scheduleTime,
      replyToPostUri: replyToUrl,
      content,
    });

    logger.info('Bluesky post result', { postResult });

    switch (postResult.type) {
      case 'success': {
        sendServerProductAnalytics.flush();
        res.status(200).json(postResult.data);
        break;
      }

      case 'error': {
        res.status(500).json({ error: 'Failed to post reply. Please try again.' });
        break;
      }

      default: {
        assertNever(postResult);
      }
    }
  } catch (error) {
    if (error instanceof ValidationError) {
      res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.message,
      });
      return;
    }

    logger.error(error);
    res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to post reply',
    });
  }
}
