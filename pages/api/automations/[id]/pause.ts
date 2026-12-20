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
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { AutomationStatus } from '@app/domains/Automations/Automation.types/AutomationDTO';
import { checkAutomationAccess } from '@app/domains/Automations/Automation.utils/checkAutomationAccess';
import { isRedditKarmaBuilder } from '@app/domains/Automations/Automation.utils/templates/isRedditKarmaBuilder';
import { WorkflowManagementService } from '@app/domains/Automations/Automation.service/WorkflowManagementService';

const log = new Logger({ name: 'automations/pause' });

const post = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    const { id } = req.query;

    if (!id || Array.isArray(id)) {
      log.debug('Invalid automation ID', { id });
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Valid automation ID is required',
      });
    }

    log.info('Pausing automation', { automationId: id });

    const automationResult = await AutomationService.getAutomationById(id as AutomationId);

    switch (automationResult.type) {
      case 'automation_not_found':
        log.warn('Automation not found', { automationId: id });

        return res.status(404).json({
          type: responseTypes.NOT_FOUND,
          message: 'Automation not found',
        });

      case 'success':
        break;

      default:
        return assertNever(automationResult);
    }

    const { projectId, workspaceId } = automationResult.data;

    if (isRedditKarmaBuilder(automationResult.data)) {
      const cancelResult = await WorkflowManagementService.cancelRedditMonitoringWorkflow(
        id as AutomationId
      );

      switch (cancelResult.type) {
        case 'success':
          log.info('Cancelled active Reddit monitoring workflow before pausing', {
            automationId: id,
            workflowRunId: cancelResult.data.cancelledWorkflowId,
          });
          break;

        case 'not_found':
          log.info('No active Reddit monitoring workflow found to cancel', { automationId: id });
          break;

        case 'error':
          console.error('Failed to cancel Reddit monitoring workflow (continuing to pause)', {
            automationId: id,
            error: cancelResult.message,
          });
          break;

        default:
          assertNever(cancelResult);
      }
    }

    const result = await AutomationService.updateAutomation({
      projectId,
      workspaceId,
      automationId: id as AutomationId,
      status: 'PAUSED' as AutomationStatus,
    });

    switch (result.type) {
      case 'success':
        log.info('Automation paused successfully', {
          automationId: id,
        });

        return res.status(200).json({
          data: result.data,
          type: responseTypes.SUCCESS,
          message: 'Automation paused successfully',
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
    log.error('Internal server error during automation pause', { error });

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info(`Handling ${req.method} request`, {
    url: req.url,
  });

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user || !user.id) {
    return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
  }

  const uid = user.id as UserId;

  if (req.method !== 'POST') {
    log.warn('Method not allowed', { method: req.method });

    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  try {
    const access = await checkAutomationAccess({ userId: uid, automationId: req.query.id });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }
  } catch (error) {
    log.error('Error checking automation access', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }

  return post(req, res);
}
