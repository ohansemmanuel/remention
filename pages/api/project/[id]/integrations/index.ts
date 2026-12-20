import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { SocialTokenService } from '@app/domains/Social/Social.service';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';
import { IntegrationTokenService } from '@app/domains/Integration/Integration.service/IntegrationToken.service';

const requestSchema = yup.object({
  id: yup.string().required('Project ID is required'),
});

const log = new Logger({ name: 'social-integrations' });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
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

    try {
      await requestSchema.validate(req.query);
    } catch (validationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message:
          validationError instanceof Error ? validationError.message : 'Validation error occurred',
      });
    }

    const projectId = req.query.id as ProjectId;

    const projectAccess = await WorkspaceAccessService.checkProjectAccess({
      userId: user.id as UserId,
      projectId,
    });

    if (projectAccess.type !== 'success') {
      return sendAccessError(res, projectAccess);
    }

    const providers = await Promise.all([
      SocialTokenService.getProjectConnectedProviders(projectId),
      IntegrationTokenService.getProjectConnectedIntegrations(projectId),
    ]);

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      data: providers,
    });
  } catch (error) {
    log.error('Failed to fetch connected providers:', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to fetch connected providers',
    });
  }
}
