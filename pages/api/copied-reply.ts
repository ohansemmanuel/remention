import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { UserActivationService } from '@app/domains/User/User.service/UserActivationService';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

type CopiedReplyPayload = {
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  platform: 'x' | 'reddit' | 'facebook' | 'bsky';
  contentLength: number;
  platformUserId?: string;
};

const log = new Logger({ name: 'copied-reply' });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const payload: CopiedReplyPayload = req.body;
    const { projectId, workspaceId, platform, contentLength, platformUserId } = payload;

    if (!projectId || !workspaceId || !platform || typeof contentLength !== 'number') {
      return res.status(400).json({
        error: 'Missing required fields: projectId, workspaceId, platform, contentLength',
      });
    }

    const userId = user.id as UserId;

    const projectAccess = await WorkspaceAccessService.checkProjectAccess({
      userId,
      projectId,
      workspaceId,
    });

    if (projectAccess.type !== 'success') {
      return sendAccessError(res, projectAccess);
    }

    try {
      await UserActivationService.trackReplyPost(userId, {
        platform,
        projectId,
        workspaceId,
        contentLength,
        type: 'manual_copy',
        platformUserId: platformUserId || 'unknown',
      });

      log.info(`Successfully tracked copied reply for user: ${userId}, project: ${projectId}`);

      return res.status(200).json({
        success: true,
      });
    } catch (trackingError) {
      console.error('Failed to track copied reply:', trackingError);

      return res.status(200).json({
        success: true,
      });
    }
  } catch (error) {
    console.error('Copied reply handler error:', error);

    return res.status(200).json({
      success: true,
    });
  }
}
