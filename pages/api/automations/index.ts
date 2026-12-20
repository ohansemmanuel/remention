import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { AutomationService } from '@app/domains/Automations/Automation.service';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { Automation } from '@app/domains/Automations/Automation.types/Automation';
import { AutomationFlow } from '@app/domains/Automations/Automation.types/AutomationFlow';
import { TEMPLATE_ALIAS } from '@app/domains/Automations/Automation.constants/templateAlias';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';
import { WorkspaceMemberProjectAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberProjectAccessService';

const log = new Logger({ name: 'automations' });

const createAutomationSchema = yup.object({
  name: yup.string().required('Automation name is required'),

  flow: yup
    .object({
      nodes: yup.array().required('Flow nodes are required'),
      edges: yup.array().required('Flow edges are required'),
      viewport: yup
        .object({
          x: yup.number().required('Flow viewport X is required'),
          y: yup.number().required('Flow viewport Y is required'),
          zoom: yup.number().required('Flow viewport zoom is required'),
        })
        .required('Viewport is required'),
    })
    .required('Flow is required'),

  projectId: yup.string().required('Project ID is required'),

  workspaceId: yup.string().required('Workspace ID is required'),

  description: yup.string().nullable(),

  metadata: yup
    .object({
      template: yup.string().oneOf(Object.values(TEMPLATE_ALIAS)).nullable(),
    })
    .nullable(),
});

const getAutomationsSchema = yup
  .object({
    projectId: yup.string(),
    workspaceId: yup.string(),
  })
  .test({
    name: 'projectId-or-workspaceId',
    message: 'Either projectId or workspaceId must be provided, but not both',
    test: (values) =>
      (!!values.projectId && !values.workspaceId) || (!values.projectId && !!values.workspaceId),
  });

/**
 * Workspace members who aren't admins only see automations of projects they can access
 */
const filterAutomationsByProjectAccess = async ({
  userId,
  workspaceId,
  automations,
}: {
  userId: UserId;
  workspaceId: WorkspaceId;
  automations: Automation[];
}) => {
  const projectIds = [...new Set(automations.map((automation) => automation.projectId))];

  const accessibleProjectIds = await Promise.all(
    projectIds.map(async (projectId) => {
      const hasAccess = await WorkspaceMemberProjectAccessService.hasUserProjectAccess(
        userId,
        projectId,
        workspaceId
      );

      return hasAccess ? projectId : null;
    })
  );

  return automations.filter((automation) => accessibleProjectIds.includes(automation.projectId));
};

const post = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    log.debug('Validating automation creation payload');

    const validatedData = await createAutomationSchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    const access = await WorkspaceAccessService.checkProjectAccess({
      userId,
      projectId: validatedData.projectId as ProjectId,
      workspaceId: validatedData.workspaceId as WorkspaceId,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    log.info('Creating new automation', {
      name: validatedData.name,
      workspaceId: validatedData.workspaceId,
      projectId: validatedData.projectId,
    });

    const result = await AutomationService.createNewAutomation({
      createdBy: userId,
      name: validatedData.name,
      flow: validatedData.flow as AutomationFlow,
      projectId: validatedData.projectId as ProjectId,
      workspaceId: validatedData.workspaceId as WorkspaceId,
      description: validatedData.description ?? null,
      metadata: validatedData.metadata?.template
        ? {
            template: validatedData.metadata?.template,
          }
        : undefined,
    });

    switch (result.type) {
      case 'success':
        log.info('Automation created successfully', {
          automationId: result.data.id,
        });

        return res.status(201).json({
          type: responseTypes.SUCCESS,
          message: 'Automation created successfully',
          id: result.data.id,
        });

      default:
        return assertNever(result.type);
    }
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      log.warn('Validation failed for automation creation', {
        errors: error.errors,
      });

      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.errors[0],
      });
    }

    log.error('Internal server error', { error });

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
};

const get = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const { projectId, workspaceId } = req.query;

    log.debug('Validating GET automation request', { query: req.query });

    await getAutomationsSchema.validate({ projectId, workspaceId }, { abortEarly: true });

    let automations;

    if (typeof projectId === 'string' && projectId) {
      const access = await WorkspaceAccessService.checkProjectAccess({
        userId,
        projectId: projectId as ProjectId,
      });

      if (access.type !== 'success') {
        return sendAccessError(res, access);
      }

      log.info('Getting automations by project ID', { projectId });
      automations = await AutomationService.getAutomationsByProjectId(projectId as ProjectId);
    } else if (typeof workspaceId === 'string' && workspaceId) {
      const access = await WorkspaceAccessService.checkWorkspaceAccess({
        userId,
        workspaceId: workspaceId as WorkspaceId,
      });

      if (access.type !== 'success') {
        return sendAccessError(res, access);
      }

      log.info('Getting automations by workspace ID', { workspaceId });
      const workspaceAutomations = await AutomationService.getAutomationsByWorkspaceId(
        workspaceId as WorkspaceId
      );

      automations =
        access.role === 'admin'
          ? workspaceAutomations
          : await filterAutomationsByProjectAccess({
              userId,
              automations: workspaceAutomations,
              workspaceId: workspaceId as WorkspaceId,
            });
    } else {
      // This should never happen due to validation
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Either projectId or workspaceId must be provided',
      });
    }

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      data: automations,
    });
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      log.warn('Validation failed for automation query', {
        errors: error.errors,
      });

      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.errors[0],
      });
    }

    log.error('Internal server error', { error });

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info(`Handling ${req.method} request`, {
    url: req.url,
    body: typeof req.body === 'object' ? Object.keys(req.body) : req.body,
  });

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user || !user.id) {
    return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
  }

  const uid = user.id as UserId;

  switch (req.method) {
    case 'POST':
      return post(req, res, uid);

    case 'GET':
      return get(req, res, uid);

    case 'PUT':
      log.info('PUT request not implemented');

      return res.status(501).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not implemented',
      });

    case 'DELETE':
      log.info('DELETE request not implemented');

      return res.status(501).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not implemented',
      });

    default:
      log.warn('Method not allowed', { method: req.method });

      return res.status(405).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not allowed',
      });
  }
}
