import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';
import { object, string, array, ValidationError } from 'yup';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { SOURCE_TYPES } from '@app/domains/Sources/Sources.constants';
import { SourcesService } from '@app/domains/Sources/Sources.service';
import { SourceType } from '@app/domains/Sources/Sources.types/SourceDTO';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { isFeatureEnabled, getFeatureDisabledResponse } from '@app/utils/features';
import { checkSourceAccess } from '@app/domains/Sources/Sources.utils/checkSourceAccess';
import { getSourceTypeFeature } from '@app/domains/Sources/Sources.utils/getSourceTypeFeature';
import { transformWebSourceUrl } from '@app/domains/Sources/Sources.utils/transformWebSourceUrl';

const log = new Logger({ name: 'single-source-api' });

const updateWebsiteSourceSchema = object({
  projectId: string().required(),
  workspaceId: string().required(),
  data: object({
    addLinks: array()
      .of(
        object({
          url: string()
            .url('Invalid URL format')
            .transform(transformWebSourceUrl)
            .required('URL is required'),
        })
      )
      .optional(),
    removeLinks: array()
      .of(
        object({
          url: string()
            .url('Invalid URL format')
            .transform(transformWebSourceUrl)
            .required('URL is required'),
        })
      )
      .optional(),
    title: string().optional(),
    description: string().optional(),
  }).optional(),
});

type UpdateWebsiteSourceInput = {
  projectId: string;
  workspaceId: string;
  data?: {
    title?: string;
    description?: string;
    addLinks?: { url: string }[];
    removeLinks?: { url: string }[];
  };
};

const updateTextSourceSchema = object({
  projectId: string().required(),
  workspaceId: string().required(),
  data: object({
    addBlocks: array()
      .of(
        object({
          content: string()
            .transform((value) => (typeof value === 'string' ? value.trim() : ''))
            .min(1, 'Text block cannot be empty')
            .required('Text block is required'),
        })
      )
      .optional(),
    title: string().optional(),
    description: string().optional(),
  }).optional(),
});

type UpdateTextSourceInput = {
  projectId: string;
  workspaceId: string;
  data?: {
    title?: string;
    description?: string;
    addBlocks?: { content: string }[];
  };
};

const deleteSourceSchema = object({
  projectId: string().required(),
  workspaceId: string().required(),
});

const get = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const { id } = req.query;

    if (!id || typeof id !== 'string') {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Source ID is required',
      });
    }

    const access = await checkSourceAccess({ userId, sourceId: id });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      data: access.source,
    });
  } catch (error) {
    log.error(error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to fetch source',
    });
  }
};

const patch = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const { id, type } = req.query;

    if (!id || typeof id !== 'string') {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Source ID is required',
      });
    }

    if (!type || typeof type !== 'string') {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Source type is required',
      });
    }

    if (!SOURCE_TYPES.includes(type as SourceType)) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Invalid source type requested',
      });
    }

    if (type === 'website' || type === 'text') {
      const sourceFeature = getSourceTypeFeature(type);

      if (!isFeatureEnabled(sourceFeature)) {
        return res.status(503).json(getFeatureDisabledResponse(sourceFeature));
      }
    }

    switch (type) {
      case 'website': {
        const validatedData: UpdateWebsiteSourceInput = await updateWebsiteSourceSchema.validate(
          req.body,
          {
            abortEarly: true,
            stripUnknown: true,
          }
        );

        if (!validatedData.data) {
          return res.status(400).json({
            type: responseTypes.BAD_REQUEST,
            message: 'Data is required',
          });
        }

        /**
         * Keep removals per request small. Matches Firestore's 30-value "in" filter limit;
         * the `delete-website-source-links` job batches its deletes by that limit.
         */
        if (validatedData.data.removeLinks?.length && validatedData.data.removeLinks.length > 30) {
          return res.status(400).json({
            type: responseTypes.BAD_REQUEST,
            message: 'Too many URLs to remove',
          });
        }

        const access = await checkSourceAccess({
          userId,
          sourceId: id,
          projectId: validatedData.projectId,
          workspaceId: validatedData.workspaceId,
        });

        if (access.type !== 'success') {
          return sendAccessError(res, access);
        }

        const updateResult = await SourcesService.updateWebsiteSource({
          sourceId: access.source.id,
          projectId: access.source.projectId,
          workspaceId: access.source.workspaceId,
          data: validatedData.data,
        });

        switch (updateResult.type) {
          case 'source_not_found':
            return res.status(404).json({
              type: responseTypes.NOT_FOUND,
              message: 'Source not found',
            });

          case 'success':
            return res.status(200).json({
              type: responseTypes.SUCCESS,
              message: 'Source updated successfully',
              data: {
                addedLinksCount: updateResult.addedLinks?.length ?? 0,
                removedLinksCount: updateResult.removedLinks?.length ?? 0,
              },
            });

          default:
            return assertNever(updateResult);
        }
      }

      case 'text': {
        const validatedData: UpdateTextSourceInput = await updateTextSourceSchema.validate(
          req.body,
          {
            abortEarly: true,
            stripUnknown: true,
          }
        );

        if (!validatedData.data) {
          return res.status(400).json({
            type: responseTypes.BAD_REQUEST,
            message: 'Data is required',
          });
        }

        const access = await checkSourceAccess({
          userId,
          sourceId: id,
          projectId: validatedData.projectId,
          workspaceId: validatedData.workspaceId,
        });

        if (access.type !== 'success') {
          return sendAccessError(res, access);
        }

        const updateResult = await SourcesService.updateTextSource({
          sourceId: access.source.id,
          projectId: access.source.projectId,
          workspaceId: access.source.workspaceId,
          data: validatedData.data,
        });

        switch (updateResult.type) {
          case 'source_not_found':
            return res.status(404).json({
              type: responseTypes.NOT_FOUND,
              message: 'Source not found',
            });

          case 'success':
            return res.status(200).json({
              type: responseTypes.SUCCESS,
              message: 'Source updated successfully',
              data: {
                addedBlocksCount: updateResult.addedBlocks.length,
              },
            });

          default:
            return assertNever(updateResult);
        }
      }

      default:
        return res.status(501).json({
          type: responseTypes.UNSUPPORTED_METHOD,
          message: 'Updates for this source type are not yet implemented',
        });
    }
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
      message: 'Failed to update source',
    });
  }
};

const deleteSource = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const { id, type } = req.query;

    if (!id || typeof id !== 'string') {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Source ID is required',
      });
    }

    if (!type || typeof type !== 'string') {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Source type is required',
      });
    }

    if (!SOURCE_TYPES.includes(type as SourceType)) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Invalid source type requested',
      });
    }

    const validatedData = await deleteSourceSchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    const access = await checkSourceAccess({
      userId,
      sourceId: id,
      projectId: validatedData.projectId,
      workspaceId: validatedData.workspaceId,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    await SourcesService.deleteSource({
      sourceId: access.source.id,
      type: type as SourceType,
      projectId: access.source.projectId,
      workspaceId: access.source.workspaceId,
    });

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      message: 'Source deleted successfully',
    });
  } catch (error) {
    log.error(error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to delete source',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info(`Handling ${req.method} request for source ID: ${req.query.id}`, {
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

  const uid = user.id as UserId;

  switch (req.method) {
    case 'GET':
      return get(req, res, uid);

    case 'PATCH':
      return patch(req, res, uid);

    case 'DELETE':
      return deleteSource(req, res, uid);

    default:
      log.warn('Method not allowed', { method: req.method });

      return res.status(405).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not allowed',
      });
  }
}
