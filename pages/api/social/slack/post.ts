import axios from 'axios';
import { Logger } from 'tslog';
import { object, string, boolean, number } from 'yup';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { sendAccessError } from '@app/utils/sendAccessError';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { NotificationsService } from '@app/domains/Notifications/Notifications.service';
import { SlackToken } from '@app/domains/Integration/Integration.types/slack/SlackToken';
import { MentionPlatform, MentionRelevance } from '@app/domains/Mention/Mention.types/Mention';
import { authorizeSocialPostRequest } from '@app/domains/Social/Social.utils/authorizeSocialPostRequest';
import { IntegrationTokenService } from '@app/domains/Integration/Integration.service/IntegrationToken.service';

const logger = new Logger({ name: 'slack-notify' });

const notifySchema = object({
  message: string().required('Message is required'),
  projectId: string().required('Project ID is required'),
  platformUserId: string().required('Platform User ID is required'),
  workspaceId: string().required('Workspace ID is required'),
  postUrl: string().required('Post URL is required'),
  author: string().optional(),
  sourcePlatform: string().required('Source Platform is required'),
  title: string().required('Title is required'),
  timestamp: number().optional(),
  rating: string().optional(),
  keyword: string().optional(),

  __triggered__from__workflow__: boolean().optional(),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  try {
    const {
      message,
      postUrl,
      projectId,
      platformUserId,
      workspaceId,
      author,
      sourcePlatform,
      title,
      timestamp,
      rating,
      keyword,
      __triggered__from__workflow__,
    } = await notifySchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });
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

    const tokenData = await IntegrationTokenService.getToken<SlackToken>({
      platformUserId,
      platform: 'slack',
      workspaceId: workspaceId as WorkspaceId,
      projectId: projectId as ProjectId,
    });

    if (!tokenData) {
      return res.status(401).json({ error: 'No Slack integration found. Please reconnect.' });
    }
    const formattedNotification = await NotificationsService.format({
      title: title || 'New Post',
      rating: rating as MentionRelevance['rating'],
      message,
      linkUrl: postUrl,
      sourcePlatform: sourcePlatform as MentionPlatform,
      author,
      destinationPlatform: 'slack',
      timestamp,
      keyword,
    });

    await axios.post(tokenData.incomingWebhook.url, formattedNotification);

    if (!__triggered__from__workflow__ && userId) {
      await sendServerProductAnalytics.trackSentNotification({
        userId,
        projectId: projectId as ProjectId,
        workspaceId: workspaceId as WorkspaceId,
        properties: {
          platformUserId,
          platform: 'slack',
        },
      });
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    logger.error('Slack Notification Error:', error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to send notification',
    });
  }
}
