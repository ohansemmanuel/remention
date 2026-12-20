import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';
import { object, string, array, ValidationError } from 'yup';

import { responseTypes } from '@app/constants/server';
import { enforceAiRateLimit, AI_CHAT_MAX_TOTAL_CHARACTERS } from '@app/utils/aiRequestLimits';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { CustomToneService } from '@app/domains/CustomTone/CustomTone.service';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { isFeatureEnabled, getFeatureDisabledResponse } from '@app/utils/features';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

type ApiResponse = {
  msg: string;
  type: string;
  data?: any;
};

const log = new Logger({ name: 'tone' });

const MAX_TONE_URLS = 20;

const createToneSchema = object({
  projectId: string().required('Project ID is required'),
  workspaceId: string().required('Workspace ID is required'),
  text: string().max(AI_CHAT_MAX_TOTAL_CHARACTERS, 'The text is too long'),
  urls: array()
    .of(string().url('Each URL must be valid').required('All strings must be URLs'))
    // Tavily extracts at most 20 URLs per request
    .max(MAX_TONE_URLS, `Please provide at most ${MAX_TONE_URLS} URLs`),
}).test('requireEither', 'Please provide one of the following: text or URLs', (value) => {
  if (!value.text && (!value.urls || value.urls.length === 0)) {
    return false;
  }

  if (value.text && value.urls && value.urls.length > 0) {
    return false;
  }

  return true;
});

const getTonesSchema = object({
  projectId: string().required('Project ID is required'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse<ApiResponse>) {
  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({
        msg: 'Unauthorized',
        type: responseTypes.UNAUTHORIZED,
      });
    }

    log.debug('Validating tone request', { body: req.body, query: req.query });

    if (req.method === 'GET') {
      const validatedQuery = await getTonesSchema.validate(req.query);

      log.info('Validated request query', { body: validatedQuery });

      const access = await WorkspaceAccessService.checkProjectAccess({
        userId: user.id as UserId,
        projectId: validatedQuery.projectId as ProjectId,
      });

      if (access.type !== 'success') {
        return sendAccessError(res, access);
      }

      const customTones = await CustomToneService.getCustomTonesByProjectId(
        validatedQuery.projectId as ProjectId
      );

      return res.status(200).json({
        msg: 'Custom tones retrieved successfully',
        type: responseTypes.SUCCESS,
        data: customTones,
      });
    }

    if (req.method === 'POST') {
      // Creating a tone calls the AI model
      if (!(await enforceAiRateLimit(res, user.id))) {
        return undefined;
      }

      const validatedBody = await createToneSchema.validate(req.body);
      log.info('Validated request body', { body: validatedBody });

      const { projectId, workspaceId, text, urls } = validatedBody;

      const access = await WorkspaceAccessService.checkProjectAccess({
        userId: user.id as UserId,
        projectId: projectId as ProjectId,
        workspaceId: workspaceId as WorkspaceId,
      });

      if (access.type !== 'success') {
        return sendAccessError(res, access);
      }

      let customTone;

      if (text) {
        customTone = await CustomToneService.createCustomToneFromText({
          text,
          createdBy: user.id as UserId,
          projectId: projectId as ProjectId,
          workspaceId: workspaceId as WorkspaceId,
        });
      } else if (urls && urls.length > 0) {
        if (!isFeatureEnabled('toneFromUrls')) {
          return res.status(503).json(getFeatureDisabledResponse('toneFromUrls'));
        }

        customTone = await CustomToneService.createCustomToneFromArticleURLs({
          urls,
          createdBy: user.id as UserId,
          projectId: projectId as ProjectId,
          workspaceId: workspaceId as WorkspaceId,
        });
      }

      return res.status(200).json({
        msg: 'Custom tone created successfully',
        type: responseTypes.SUCCESS,
        data: customTone,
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

    log.error('Error processing custom tone request', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });

    return res.status(500).json({
      msg: 'Internal server error',
      type: responseTypes.INTERNAL_ERROR,
    });
  }
}

export const config = {
  api: {
    // Support larger text payloads
    responseLimit: '5mb',
  },
};
