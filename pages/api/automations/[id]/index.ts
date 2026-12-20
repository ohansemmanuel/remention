import * as yup from 'yup';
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
import { Automation } from '@app/domains/Automations/Automation.types/Automation';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { AutomationFlow } from '@app/domains/Automations/Automation.types/AutomationFlow';
import { AutomationStatus } from '@app/domains/Automations/Automation.types/AutomationDTO';
import { checkAutomationAccess } from '@app/domains/Automations/Automation.utils/checkAutomationAccess';

const log = new Logger({ name: 'automation' });

const updateAutomationSchema = yup.object({
  name: yup.string(),
  description: yup.string().nullable(),
  flow: yup
    .object({
      nodes: yup.array().required('Nodes are required'),
      edges: yup.array().required('Edges are required'),
      viewport: yup
        .object({
          x: yup.number().required('Viewport X is required'),
          y: yup.number().required('Viewport Y is required'),
          zoom: yup.number().required('Viewport zoom is required'),
        })
        .required('Viewport is required'),
    })
    .notRequired()
    .default(undefined),
  status: yup.string().oneOf(['DRAFT', 'LIVE', 'PAUSED']),
  projectId: yup.string().required('Project ID is required'),
  workspaceId: yup.string().required('Workspace ID is required'),
});

const get = (res: NextApiResponse, automation: Automation) =>
  res.status(200).json({
    type: responseTypes.SUCCESS,
    data: automation,
  });

const patch = async (req: NextApiRequest, res: NextApiResponse, automation: Automation) => {
  try {
    const automationId = automation.id;

    log.debug('Validating automation update payload', {
      automationId,
    });

    const validatedData = await updateAutomationSchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    log.info('Updating automation', {
      automationId,
      fields: Object.keys(validatedData),
    });

    if (
      validatedData.projectId !== automation.projectId ||
      validatedData.workspaceId !== automation.workspaceId
    ) {
      return sendAccessError(res, { type: 'forbidden' });
    }

    // Handle other fields update
    const updateData: Parameters<typeof AutomationService.updateAutomation>[0] = {
      automationId,
      projectId: automation.projectId,
      workspaceId: automation.workspaceId,
    };

    if (validatedData.status) {
      updateData.status = validatedData.status as AutomationStatus;
    }

    if (validatedData.name) {
      updateData.name = validatedData.name;
    }

    if (validatedData.description !== undefined) {
      updateData.description = validatedData.description;
    }

    if (validatedData.flow) {
      updateData.flow = validatedData.flow as AutomationFlow;
    }

    // Only perform update if there are fields to update
    if (Object.keys(updateData).length > 3) {
      const result = await AutomationService.updateAutomation(updateData);

      switch (result.type) {
        case 'success':
          log.info('Automation updated successfully', { automationId });

          return res.status(200).json({
            type: responseTypes.SUCCESS,
            data: result.data,
            message: 'Automation updated successfully',
          });

        case 'automation_not_found':
          return res.status(404).json({
            type: responseTypes.NOT_FOUND,
            message: 'Automation not found',
          });

        default:
          return assertNever(result);
      }
    }

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      message: 'No changes to apply',
    });
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      log.warn('Validation failed for automation update', {
        errors: error.errors,
      });

      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.errors[0],
      });
    }

    log.error('Error updating automation:', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
};

const deleteAutomation = async (res: NextApiResponse, automationId: AutomationId) => {
  try {
    log.info('Deleting automation', { automationId });

    const result = await AutomationService.deleteAutomation(automationId);

    switch (result.type) {
      case 'success':
        log.info('Automation deleted successfully', { automationId });

        return res.status(200).json({
          type: responseTypes.SUCCESS,
          message: 'Automation deleted successfully',
        });

      case 'automation_not_found':
        return res.status(404).json({
          type: responseTypes.NOT_FOUND,
          message: 'Automation not found',
        });

      case 'error':
        log.error('Error deleting automation', { message: result.message });

        return res.status(500).json({
          type: responseTypes.INTERNAL_ERROR,
          message: result.message,
        });

      default:
        return assertNever(result);
    }
  } catch (error) {
    log.error('Error deleting automation:', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info(`Handling ${req.method} request for automation ID: ${req.query.id}`, {
    method: req.method,
    url: req.url,
  });

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user || !user.id) {
    return res.status(401).json({
      type: responseTypes.UNAUTHORIZED,
      message: 'Unauthorized',
    });
  }

  if (!['GET', 'PATCH', 'DELETE'].includes(req.method ?? '')) {
    log.warn('Method not allowed', { method: req.method });

    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  try {
    const access = await checkAutomationAccess({
      userId: user.id as UserId,
      automationId: req.query.id,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    switch (req.method) {
      case 'GET':
        return get(res, access.automation);

      case 'PATCH':
        return await patch(req, res, access.automation);

      default:
        return await deleteAutomation(res, access.automation.id);
    }
  } catch (error) {
    log.error('Error checking automation access', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
