import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { MentionService } from '@app/domains/Mention/Mention.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

const log = new Logger({ name: 'mention-labels-api' });

const addLabelSchema = yup
  .object({
    url: yup.string().required('Mention URL is required'),
    labelId: yup.string().optional(),
    labelIds: yup.array().of(yup.string().required()).optional(),
    projectId: yup.string().required('Project ID is required'),
  })
  .test(
    'at-least-one',
    'Either labelId or labelIds must be provided',
    (value) => !!(value.labelId || (value.labelIds && value.labelIds.length > 0))
  );

const removeLabelSchema = yup
  .object({
    url: yup.string().required('Mention URL is required'),
    labelId: yup.string().optional(),
    labelIds: yup.array().of(yup.string().required()).optional(),
    projectId: yup.string().required('Project ID is required'),
  })
  .test(
    'at-least-one',
    'Either labelId or labelIds must be provided',
    (value) => !!(value.labelId || (value.labelIds && value.labelIds.length > 0))
  );

const getLabelsSchema = yup.object({
  url: yup.string().required('Mention URL is required'),
  projectId: yup.string().required('Project ID is required'),
  populate: yup.boolean().optional(),
});

async function handleGetLabels(req: NextApiRequest, res: NextApiResponse, userId: UserId) {
  const { url, projectId, populate } = await getLabelsSchema.validate(req.query, {
    abortEarly: false,
    stripUnknown: true,
  });

  const projectAccess = await WorkspaceAccessService.checkProjectAccess({
    userId,
    projectId: projectId as ProjectId,
  });

  if (projectAccess.type !== 'success') {
    return sendAccessError(res, projectAccess);
  }

  // Get all mentions matching url and projectId
  const mentions = await MentionService.getMentionsByUrlAndProjectId(url, projectId);

  if (!mentions.length) {
    return res.status(404).json({
      type: responseTypes.NOT_FOUND,
      message: 'Mention not found',
    });
  }

  // For simplicity, use the first mention's labelIds (should be the same for all)
  const labelIds = mentions[0].labelIds || [];

  if (populate) {
    const { LabelService } = await import('@app/domains/Label/Label.service');
    const labels = await LabelService.getLabelsByProjectId(projectId);
    const populatedLabels = labelIds
      .map((labelId: string) => {
        const label = labels.find((l) => l.id === labelId);
        if (!label) return null;
        return {
          id: label.id,
          value: label.value,
          color: label.color,
          createdAt: label.createdAt.toMillis(),
        };
      })
      .filter((label): label is NonNullable<typeof label> => label !== null);
    return res.status(200).json({ type: 'success', data: populatedLabels });
  }
  return res.status(200).json({ type: 'success', data: labelIds });
}

async function handleAddLabel(req: NextApiRequest, res: NextApiResponse, userId: UserId) {
  const { url, labelId, labelIds, projectId } = await addLabelSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });

  const projectAccess = await WorkspaceAccessService.checkProjectAccess({
    userId,
    projectId: projectId as ProjectId,
  });

  if (projectAccess.type !== 'success') {
    return sendAccessError(res, projectAccess);
  }

  // Handle single label
  if (labelId && !labelIds) {
    const result = await MentionService.addLabelToMentionsByUrlAndProjectId({
      url,
      labelId,
      projectId,
    });
    switch (result.type) {
      case 'success':
        return res.status(201).json({ type: 'success', data: result.data });

      case 'mention_not_found':
        return res.status(404).json({ type: responseTypes.NOT_FOUND, message: result.message });

      case 'label_already_exists':
        return res.status(409).json({ type: 'label_already_exists', message: result.message });

      default:
        return res
          .status(500)
          .json({ type: responseTypes.INTERNAL_ERROR, message: 'Unknown error occurred' });
    }
  }

  // Handle multiple labels
  if (labelIds && labelIds.length > 0) {
    const result = await MentionService.addMultipleLabelsToMentionsByUrlAndProjectId({
      url,
      labelIds,
      projectId,
    });
    switch (result.type) {
      case 'success':
        return res.status(201).json({ type: 'success', data: result.data });

      case 'mention_not_found':
        return res.status(404).json({ type: responseTypes.NOT_FOUND, message: result.message });

      case 'labels_already_exist':
        return res.status(409).json({ type: 'labels_already_exist', message: result.message });

      default:
        return res
          .status(500)
          .json({ type: responseTypes.INTERNAL_ERROR, message: 'Unknown error occurred' });
    }
  }

  return res.status(400).json({
    type: responseTypes.BAD_REQUEST,
    message: 'Either labelId or labelIds must be provided',
  });
}

async function handleRemoveLabel(req: NextApiRequest, res: NextApiResponse, userId: UserId) {
  const { url, labelId, labelIds, projectId } = await removeLabelSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });

  const projectAccess = await WorkspaceAccessService.checkProjectAccess({
    userId,
    projectId: projectId as ProjectId,
  });

  if (projectAccess.type !== 'success') {
    return sendAccessError(res, projectAccess);
  }

  // Handle single label removal
  if (labelId && !labelIds) {
    const result = await MentionService.removeLabelFromMentionsByUrlAndProjectId({
      url,
      labelId,
      projectId,
    });

    switch (result.type) {
      case 'success':
        return res.status(200).json({ type: 'success', data: result.data });

      case 'mention_not_found':
        return res.status(404).json({ type: responseTypes.NOT_FOUND, message: result.message });

      case 'label_not_found':
        return res.status(404).json({ type: 'label_not_found', message: result.message });

      default:
        return res
          .status(500)
          .json({ type: responseTypes.INTERNAL_ERROR, message: 'Unknown error occurred' });
    }
  }

  // Handle multiple labels removal
  if (labelIds && labelIds.length > 0) {
    const result = await MentionService.removeMultipleLabelsFromMentionsByUrlAndProjectId({
      url,
      labelIds,
      projectId,
    });

    switch (result.type) {
      case 'success':
        return res.status(200).json({ type: 'success', data: result.data });

      case 'mention_not_found':
        return res.status(404).json({ type: responseTypes.NOT_FOUND, message: result.message });

      case 'labels_not_found':
        return res.status(404).json({ type: 'labels_not_found', message: result.message });

      default:
        return res
          .status(500)
          .json({ type: responseTypes.INTERNAL_ERROR, message: 'Unknown error occurred' });
    }
  }

  return res.status(400).json({
    type: responseTypes.BAD_REQUEST,
    message: 'Either labelId or labelIds must be provided',
  });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);
    if (!user?.id) {
      return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
    }

    const userId = user.id as UserId;

    switch (req.method) {
      case 'GET':
        return await handleGetLabels(req, res, userId);

      case 'POST':
        return await handleAddLabel(req, res, userId);

      case 'DELETE':
        return await handleRemoveLabel(req, res, userId);

      default:
        return res
          .status(405)
          .json({ type: responseTypes.UNSUPPORTED_METHOD, message: 'Method not allowed' });
    }
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return res.status(400).json({ type: responseTypes.BAD_REQUEST, details: error.errors });
    }

    log.error('Error in mention labels API:', error);
    return res
      .status(500)
      .json({ type: responseTypes.INTERNAL_ERROR, message: 'Internal server error' });
  }
}
