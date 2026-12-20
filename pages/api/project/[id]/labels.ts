import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { LabelService } from '@app/domains/Label/Label.service';
import { Project } from '@app/domains/Project/Project.types/Project';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

const log = new Logger({ name: 'project-labels-api' });

const createLabelSchema = yup.object({
  value: yup.string().required('Label value is required'),
  description: yup.string().optional(),
  color: yup.string().optional(),
});

const updateLabelSchema = yup.object({
  value: yup.string().optional(),
  description: yup.string().optional(),
  color: yup.string().optional(),
});

async function handleGetLabels(req: NextApiRequest, res: NextApiResponse, project: Project) {
  const { workspaceId } = req.query;

  if (workspaceId && typeof workspaceId === 'string') {
    // Workspace labels are only readable through a project of that same workspace
    if (workspaceId !== project.workspaceId) {
      return sendAccessError(res, { type: 'forbidden' });
    }

    const labels = await LabelService.getLabelsByWorkspaceId(project.workspaceId);
    return res.status(200).json({ type: 'success', data: labels });
  }

  const labels = await LabelService.getLabelsByProjectId(project.id);
  return res.status(200).json({ type: 'success', data: labels });
}

async function handleCreateLabel(
  req: NextApiRequest,
  res: NextApiResponse,
  project: Project,
  userId: UserId
) {
  const validatedData = await createLabelSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });

  const result = await LabelService.createLabel({
    projectId: project.id,
    color: validatedData.color,
    value: validatedData.value,
    description: validatedData.description,
    workspaceId: project.workspaceId,
    createdBy: userId,
  });

  if (result.type === 'duplicate') {
    return res.status(409).json(result);
  }

  if (result.type !== 'success') {
    return res.status(500).json(result);
  }

  return res.status(201).json(result);
}

async function handleUpdateLabel(req: NextApiRequest, res: NextApiResponse, projectId: ProjectId) {
  const { labelId } = req.query;
  if (!labelId || typeof labelId !== 'string') {
    return res.status(400).json({ type: 'bad_request', message: 'labelId is required' });
  }

  const validatedData = await updateLabelSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });

  const result = await LabelService.updateLabel(
    labelId,
    {
      value: validatedData.value,
      description: validatedData.description,
      color: validatedData.color,
    },
    projectId
  );

  if (result.type === 'duplicate') {
    return res.status(409).json(result);
  }

  if (result.type === 'not_found') {
    return res.status(404).json(result);
  }

  if (result.type !== 'success') {
    return res.status(500).json(result);
  }

  return res.status(200).json(result);
}

async function handleDeleteLabel(req: NextApiRequest, res: NextApiResponse, projectId: ProjectId) {
  const { labelId } = req.query;
  if (!labelId || typeof labelId !== 'string') {
    return res.status(400).json({ type: 'bad_request', message: 'labelId is required' });
  }

  const result = await LabelService.deleteLabel(labelId, projectId);
  if (result.type === 'not_found') {
    return res.status(404).json(result);
  }
  if (result.type !== 'success') {
    return res.status(500).json(result);
  }
  return res.status(200).json(result);
}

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
      case 'GET':
        return await handleGetLabels(req, res, projectAccess.project);

      case 'POST':
        return await handleCreateLabel(req, res, projectAccess.project, userId);

      case 'PATCH':
        return await handleUpdateLabel(req, res, projectId);

      case 'DELETE':
        return await handleDeleteLabel(req, res, projectId);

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

    log.error('Error in labels API:', error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
