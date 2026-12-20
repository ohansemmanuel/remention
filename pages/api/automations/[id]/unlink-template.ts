import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { AutomationService } from '@app/domains/Automations/Automation.service';
import { checkAutomationAccess } from '@app/domains/Automations/Automation.utils/checkAutomationAccess';

const log = new Logger({ name: 'automations/unlink-template' });

const patch = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const { id } = req.query;
    const { projectId, workspaceId } = req.body;

    if (!id || Array.isArray(id)) {
      log.debug('Invalid automation ID', { id });
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Valid automation ID is required',
      });
    }

    if (!projectId || !workspaceId) {
      log.debug('Missing required parameters', { projectId, workspaceId });

      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Project ID and workspace ID are required',
      });
    }

    const access = await checkAutomationAccess({
      userId,
      projectId,
      workspaceId,
      automationId: id,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    log.info('Unlinking template from automation', {
      automationId: id,
      projectId,
      workspaceId,
    });

    const result = await AutomationService.unlinkAutomationTemplate({
      automationId: access.automation.id,
      projectId: access.automation.projectId,
      workspaceId: access.automation.workspaceId,
    });

    switch (result.type) {
      case 'success':
        log.info('Template unlinked successfully', { automationId: id });

        return res.status(200).json({
          type: responseTypes.SUCCESS,
          message: 'Template unlinked successfully',
        });

      case 'automation_not_found':
        log.warn('Automation not found', { automationId: id });

        return res.status(404).json({
          type: responseTypes.NOT_FOUND,
          message: 'Automation not found',
        });

      default:
        return assertNever(result);
    }
  } catch (error) {
    log.error('Error unlinking template', { error, automationId: req.query.id });

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user?.id) {
    log.debug('Unauthorized request');

    return res.status(401).json({
      type: responseTypes.UNAUTHORIZED,
      message: 'Unauthorized',
    });
  }

  switch (req.method) {
    case 'PATCH':
      return patch(req, res, user.id as UserId);

    default:
      return res.status(405).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not allowed',
      });
  }
};

export default handler;
