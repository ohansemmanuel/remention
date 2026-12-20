import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';
import { object, string, ValidationError } from 'yup';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { HumaniserService } from '@app/domains/Humaniser/Humaniser.service';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

const log = new Logger({ name: 'humanizer' });

const humanizeContentSchema = object({
  projectId: string().required('Project ID is required'),
  workspaceId: string().required('Workspace ID is required'),
  text: string().required('Text to humanize is required'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user || !user.id) {
      return res.status(401).json({
        msg: 'Unauthorized',
        type: responseTypes.UNAUTHORIZED,
      });
    }

    if (req.method === 'POST') {
      const validatedBody = await humanizeContentSchema.validate(req.body);

      log.info('Validated request body', { body: validatedBody });

      const { projectId, workspaceId, text } = validatedBody;

      const access = await WorkspaceAccessService.checkProjectAccess({
        userId: user.id as UserId,
        projectId: projectId as ProjectId,
        workspaceId: workspaceId as WorkspaceId,
      });

      if (access.type !== 'success') {
        return sendAccessError(res, access);
      }

      const humanisedContent = await HumaniserService.humanizeContent({
        text,
        projectId: projectId as ProjectId,
        workspaceId: workspaceId as WorkspaceId,
      });

      return res.status(200).json({
        msg: 'Content humanized successfully',
        type: responseTypes.SUCCESS,
        data: humanisedContent,
      });
    }

    return res
      .status(405)
      .json({ msg: 'Method not allowed', type: responseTypes.UNSUPPORTED_METHOD });
  } catch (error) {
    if (error instanceof ValidationError) {
      log.warn('Validation error', {
        error: error.message,
        invalidFields: error.errors,
      });

      return res.status(400).json({
        msg: error.message,
        type: responseTypes.BAD_REQUEST,
      });
    }

    log.error(error);

    return res.status(500).json({
      msg: 'Internal server error',
      type: responseTypes.INTERNAL_ERROR,
    });
  }
}
