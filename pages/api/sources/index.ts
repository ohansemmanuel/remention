import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';
import { object, string, array, ValidationError } from 'yup';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { SourcesService } from '@app/domains/Sources/Sources.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { isFeatureEnabled, getFeatureDisabledResponse } from '@app/utils/features';
import { SourceType, SourceStatus } from '@app/domains/Sources/Sources.types/SourceDTO';
import { getSourceTypeFeature } from '@app/domains/Sources/Sources.utils/getSourceTypeFeature';
import { transformWebSourceUrl } from '@app/domains/Sources/Sources.utils/transformWebSourceUrl';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

const log = new Logger({ name: 'sources-api' });

const createWebsiteSourceSchema = object({
  type: string().oneOf(['website']).optional(),
  links: array()
    .of(
      object({
        url: string()
          .url('Invalid URL format')
          .transform(transformWebSourceUrl)
          .required('URL is required'),
      })
    )
    .min(1, 'At least one link is required')
    .required('Links are required'),
  title: string().required('Title is required'),
  description: string().optional(),
  projectId: string().required('Project ID is required'),
  workspaceId: string().required('Workspace ID is required'),
});

type CreateWebsiteSourceInput = {
  type?: 'website';
  links: { url: string }[];
  title: string;
  description?: string;
  projectId: string;
  workspaceId: string;
};

const createTextSourceSchema = object({
  type: string().oneOf(['text']).required('Source type is required'),
  blocks: array()
    .of(
      object({
        content: string()
          .transform((value) => (typeof value === 'string' ? value.trim() : ''))
          .min(1, 'Text block cannot be empty')
          .required('Text block is required'),
      })
    )
    .min(1, 'At least one text block is required')
    .required('Text blocks are required'),
  title: string().required('Title is required'),
  description: string().optional(),
  projectId: string().required('Project ID is required'),
  workspaceId: string().required('Workspace ID is required'),
});

type CreateTextSourceInput = {
  type: 'text';
  blocks: { content: string }[];
  title: string;
  description?: string;
  projectId: string;
  workspaceId: string;
};

/**
 * The user must be able to access the project (and workspace) the source is created in
 */
const checkSourceProjectAccess = (
  userId: UserId,
  { projectId, workspaceId }: { projectId: string; workspaceId: string }
) =>
  WorkspaceAccessService.checkProjectAccess({
    userId,
    projectId: projectId as ProjectId,
    workspaceId: workspaceId as WorkspaceId,
  });

const post = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const sourceType = req.body?.type === 'text' ? 'text' : 'website';
    const sourceFeature = getSourceTypeFeature(sourceType);

    if (!isFeatureEnabled(sourceFeature)) {
      return res.status(503).json(getFeatureDisabledResponse(sourceFeature));
    }

    if (sourceType === 'text') {
      const validatedData: CreateTextSourceInput = await createTextSourceSchema.validate(req.body, {
        abortEarly: true,
        stripUnknown: true,
      });

      const access = await checkSourceProjectAccess(userId, validatedData);

      if (access.type !== 'success') {
        return sendAccessError(res, access);
      }

      const source = await SourcesService.createTextSource({
        userId,
        title: validatedData.title,
        description: validatedData.description,
        blocks: validatedData.blocks,
        projectId: validatedData.projectId as ProjectId,
        workspaceId: validatedData.workspaceId as WorkspaceId,
      });

      return res.status(201).json({
        type: responseTypes.SUCCESS,
        message: 'Source created successfully',
        data: source,
      });
    }

    const validatedData: CreateWebsiteSourceInput = await createWebsiteSourceSchema.validate(
      req.body,
      {
        abortEarly: true,
        stripUnknown: true,
      }
    );

    if (!validatedData.links.length) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'At least one link is required',
      });
    }

    const access = await checkSourceProjectAccess(userId, validatedData);

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    const uniqueLinks = [...new Set(validatedData.links.map((link) => link.url))];

    const source = await SourcesService.createWebsiteSource({
      userId,
      title: validatedData.title,
      description: validatedData.description,
      links: uniqueLinks.map((url) => ({ url })),
      projectId: validatedData.projectId as ProjectId,
      workspaceId: validatedData.workspaceId as WorkspaceId,
    });

    return res.status(201).json({
      type: responseTypes.SUCCESS,
      message: 'Source created successfully',
      data: source,
    });
  } catch (error) {
    log.error(error);

    if (error instanceof ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Validation error',
        errors: error.errors,
      });
    }

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to create source',
    });
  }
};

const get = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const { projectId, type, status } = req.query;

    if (!projectId || typeof projectId !== 'string') {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Project ID is required',
      });
    }

    if (!type || typeof type !== 'string') {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Source type is required',
      });
    }

    if (!['website', 'file', 'text', 'qa', 'notion'].includes(type)) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Invalid source type requested',
      });
    }

    const statusQuery = status?.toString();

    if (statusQuery && !['ready', 'processing', 'error'].includes(statusQuery)) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Invalid status value',
      });
    }

    const access = await WorkspaceAccessService.checkProjectAccess({
      userId,
      projectId: projectId as ProjectId,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    const sources = await SourcesService.getSourcesByProjectId(
      projectId as ProjectId,
      type as SourceType,
      statusQuery as SourceStatus | undefined
    );

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      data: sources,
    });
  } catch (error) {
    log.error(error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to fetch sources',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info(`Handling ${req.method} request`, {
    url: req.url,
    body: req.body,
    query: req.query,
  });

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user || !user.id) {
    return res.status(401).json({
      type: responseTypes.UNAUTHORIZED,
      message: 'Unauthorized',
    });
  }

  const uid = user.id as UserId;

  switch (req.method) {
    case 'POST':
      return post(req, res, uid);

    case 'GET':
      return get(req, res, uid);

    default:
      log.warn('Method not allowed', { method: req.method });

      return res.status(405).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not allowed',
      });
  }
}
