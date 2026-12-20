import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { isProjectKeywordOrAll } from '@app/domains/Keyword/Keyword.utils/isProjectKeywordOrAll';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';
import { NotificationSettingsService } from '@app/domains/Notification/Notification.service/NotificationSettingsService';

const log = new Logger({ name: 'notification-settings-api' });

const createSchema = yup.object({
  workspaceId: yup.string().required('Workspace ID is required'),
  platform: yup.string().oneOf(['slack', 'discord']).required('Platform is required'),
  platformUserId: yup.string().required('Platform user ID is required'),
  keywordId: yup.string().required('Keyword ID is required'),
  relevance: yup
    .array()
    .of(yup.string().oneOf(['high', 'medium', 'low']).required())
    .min(1, 'At least one relevance level is required')
    .required('Relevance is required'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    const projectId = req.query.id as ProjectId;

    if (!projectId) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Project ID is required',
      });
    }

    const userId = user.id as UserId;
    const projectAccess = await WorkspaceAccessService.checkProjectAccess({ userId, projectId });

    if (projectAccess.type !== 'success') {
      return sendAccessError(res, projectAccess);
    }

    switch (req.method) {
      case 'GET': {
        const settings = await NotificationSettingsService.getByProjectId(projectId);
        return res.status(200).json({ type: responseTypes.SUCCESS, data: settings });
      }

      case 'POST': {
        const body = await createSchema.validate(req.body, {
          abortEarly: false,
          stripUnknown: true,
        });

        // The setting must be created in the project's own workspace
        if (body.workspaceId !== projectAccess.project.workspaceId) {
          return sendAccessError(res, { type: 'forbidden' });
        }

        // The keyword must be 'all' or one of this project's keywords
        if (!(await isProjectKeywordOrAll(body.keywordId, projectId))) {
          return sendAccessError(res, { type: 'forbidden' });
        }

        const result = await NotificationSettingsService.create({
          projectId,
          createdBy: userId,
          platformUserId: body.platformUserId,
          keywordId: body.keywordId as string as any,
          workspaceId: body.workspaceId as WorkspaceId,
          platform: body.platform as 'slack' | 'discord',
          relevance: body.relevance as ('high' | 'medium' | 'low')[],
        });

        return res.status(201).json(result);
      }

      default:
        return res.status(405).json({
          type: responseTypes.UNSUPPORTED_METHOD,
          message: 'Method not allowed',
        });
    }
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        details: error.errors,
      });
    }

    log.error('Error in notification settings API:', error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
