import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { isProjectKeywordOrAll } from '@app/domains/Keyword/Keyword.utils/isProjectKeywordOrAll';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';
import { NotificationSettingId } from '@app/domains/Notification/Notification.types/NotificationSettingId';
import { NotificationSettingsService } from '@app/domains/Notification/Notification.service/NotificationSettingsService';

const log = new Logger({ name: 'notification-setting-api' });

const updateSchema = yup.object({
  keywordId: yup.string().optional(),
  relevance: yup
    .array()
    .of(yup.string().oneOf(['high', 'medium', 'low']).required())
    .min(1)
    .optional(),
  enabled: yup.boolean().optional(),
  platformUserId: yup.string().optional(),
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
    const settingId = req.query.settingId as NotificationSettingId;

    if (!projectId) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Project ID is required',
      });
    }

    if (!settingId) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Setting ID is required',
      });
    }

    const projectAccess = await WorkspaceAccessService.checkProjectAccess({
      userId: user.id as UserId,
      projectId,
    });

    if (projectAccess.type !== 'success') {
      return sendAccessError(res, projectAccess);
    }

    // The setting must belong to the project the user was authorized for
    const projectSettings = await NotificationSettingsService.getByProjectId(projectId);

    const existingSetting = projectSettings.find((setting) => setting.id === settingId);

    if (!existingSetting) {
      return res.status(404).json({
        type: responseTypes.NOT_FOUND,
        message: 'Notification setting not found',
      });
    }

    switch (req.method) {
      case 'PUT': {
        const body = await updateSchema.validate(req.body, {
          abortEarly: false,
          stripUnknown: true,
        });

        // A changed keyword must belong to this project. An unchanged one is
        // allowed even if it was since deleted, so the setting stays editable.
        if (
          body.keywordId &&
          body.keywordId !== existingSetting.keywordId &&
          !(await isProjectKeywordOrAll(body.keywordId, projectId))
        ) {
          return sendAccessError(res, { type: 'forbidden' });
        }

        const result = await NotificationSettingsService.update(settingId, {
          keywordId: body.keywordId as any,
          relevance: body.relevance as ('high' | 'medium' | 'low')[] | undefined,
          enabled: body.enabled,
          platformUserId: body.platformUserId,
        });

        if (result.type === 'not_found') {
          return res.status(404).json({
            type: responseTypes.NOT_FOUND,
            message: 'Notification setting not found',
          });
        }

        return res.status(200).json(result);
      }

      case 'DELETE': {
        const result = await NotificationSettingsService.delete(settingId, projectId);

        if (result.type === 'not_found') {
          return res.status(404).json({
            type: responseTypes.NOT_FOUND,
            message: 'Notification setting not found',
          });
        }

        return res.status(200).json(result);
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

    log.error('Error in notification setting API:', error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
