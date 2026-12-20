import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectService } from '@app/domains/Project/Project.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

const log = new Logger({ name: 'project-reply-settings-api' });

const updateReplySettingsSchema = yup.object({
  replyInstruction: yup.string(),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') {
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

    const projectId = req.query.id as ProjectId;
    if (!projectId) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Project ID is required',
      });
    }

    const validatedData = await updateReplySettingsSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    // Get current project to verify it exists and the user can access it
    const projectAccess = await WorkspaceAccessService.checkProjectAccess({
      userId: user.id as UserId,
      projectId,
    });

    if (projectAccess.type !== 'success') {
      return sendAccessError(res, projectAccess);
    }

    /**
     * Update project reply instruction only if it changed
     */
    if (projectAccess.project.replyInstruction !== validatedData.replyInstruction) {
      await ProjectService.updateReplyInstruction(projectId, validatedData.replyInstruction ?? '');
    }

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      message: 'Reply settings updated successfully',
    });
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        details: error.errors,
      });
    }

    log.error('Error updating reply settings:', error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
