import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { MentionService } from '@app/domains/Mention/Mention.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

const log = new Logger({ name: 'mentions-read-api' });

const bodySchema = yup.object({
  url: yup.string().required('Mention URL is required'),
  projectId: yup.string().required('Project ID is required'),
  workspaceId: yup.string().required('Workspace ID is required'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    const validatedBody = await bodySchema.validate(req.body);

    const projectAccess = await WorkspaceAccessService.checkProjectAccess({
      userId: user.id as UserId,
      projectId: validatedBody.projectId as ProjectId,
      workspaceId: validatedBody.workspaceId as WorkspaceId,
    });

    if (projectAccess.type !== 'success') {
      return sendAccessError(res, projectAccess);
    }

    await MentionService.markMentionAsUnread({
      url: validatedBody.url,
      projectId: validatedBody.projectId as ProjectId,
      workspaceId: validatedBody.workspaceId as WorkspaceId,
    });

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      data: {
        url: validatedBody.url,
        isRead: false,
      },
    });
  } catch (error) {
    log.error('Error marking mention as unread');

    if (error instanceof yup.ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.message,
      });
    }

    console.error(error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
