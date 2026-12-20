import { Logger } from 'tslog';
import { object, string } from 'yup';
import { AtpAgent } from '@atproto/api';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { UserId } from '@app/domains/User/User.types/UserId';
import { sendAccessError } from '@app/utils/sendAccessError';
import { SocialTokenService } from '@app/domains/Social/Social.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { BlueskyToken } from '@app/domains/Social/Social.types/SocialToken';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

const logger = new Logger({
  name: 'bluesky-auth',
});

const blueskyAuthSchema = object({
  projectId: string().required('Project ID is required'),
  handle: string().required('Bluesky handle is required'),
  appPassword: string().required('App password is required'),
  workspaceId: string().required('Workspace ID is required'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user?.id) {
    return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
  }

  const userId = user.id as UserId;

  try {
    const validatedBody = await blueskyAuthSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    const access = await WorkspaceAccessService.checkProjectAccess({
      userId,
      projectId: validatedBody.projectId as ProjectId,
      workspaceId: validatedBody.workspaceId as WorkspaceId,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    const { handle: rawHandle, appPassword } = validatedBody;
    const { id: projectId, workspaceId } = access.project;

    // Clean the handle to remove any invisible characters including LRO (8236)- Incase user copied the handle from the UI (which adds invisible characters)
    const handle = rawHandle.trim().replace(/[\u200B-\u200D\uFEFF\u202A-\u202E\u2066-\u2069]/g, '');

    logger.info('Starting Bluesky authentication', {
      handle,
      userId,
      projectId,
      workspaceId,
    });

    // Validate credentials by attempting to login
    const agent = new AtpAgent({
      service: 'https://bsky.social',
    });

    try {
      logger.info('Attempting Bluesky login', { handle });

      await agent.login({
        identifier: handle,
        password: appPassword,
      });

      logger.info('Successfully validated Bluesky credentials', { handle });

      // Get user profile information
      logger.info('Fetching Bluesky profile', { handle });

      const profileResponse = await agent.app.bsky.actor.getProfile({
        actor: handle,
      });

      const profile = profileResponse.data;
      logger.info('Successfully fetched Bluesky profile', {
        handle,
        displayName: profile.displayName,
        hasAvatar: !!profile.avatar,
      });

      // Prepare token data with all required fields
      const tokenData: Omit<BlueskyToken, 'createdAt' | 'updatedAt'> = {
        handle,
        appPassword,
        platform: 'bsky',
        userId,
        projectId,
        workspaceId,
        platformUserName: profile.displayName || handle,
        platformUserId: handle, // Use handle as platform user ID
      };

      logger.info('Saving Bluesky credentials to database', { handle });

      // Save credentials to database
      await SocialTokenService.saveToken<BlueskyToken>(tokenData);

      logger.info('Successfully saved Bluesky credentials to database', { handle });

      await sendServerProductAnalytics.trackSocialAccountConnection({
        userId,
        projectId,
        workspaceId,
        properties: {
          platform: 'bsky',
          platformUserId: handle,
          platformUsername: profile.displayName || handle,
        },
      });

      await sendServerProductAnalytics.flush();

      logger.info('Successfully completed Bluesky authentication flow', { handle });

      return res.status(200).json({
        success: true,
        message: 'Bluesky account connected successfully',
        user: {
          handle,
          displayName: profile.displayName,
          avatar: profile.avatar,
          description: profile.description,
        },
      });
    } catch (loginError) {
      logger.error('Failed to validate Bluesky credentials', {
        handle,
        error: loginError instanceof Error ? loginError.message : String(loginError),
        stack: loginError instanceof Error ? loginError.stack : undefined,
      });

      return res.status(401).json({
        error: 'Invalid Bluesky credentials. Please check your handle and app password',
      });
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'ValidationError') {
      logger.error('Validation error in Bluesky auth', {
        error: error.message,
        details: error,
      });

      return res.status(400).json({
        error: 'Invalid request data',
        details: error.message,
      });
    }

    logger.error('Unexpected error in Bluesky auth', {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });

    return res.status(500).json({ error: 'Internal server error' });
  }
}
