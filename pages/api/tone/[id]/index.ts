import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';
import { object, string, array, ValidationError } from 'yup';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { checkResourceAccess } from '@app/utils/checkResourceAccess';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { CustomToneService } from '@app/domains/CustomTone/CustomTone.service';
import { CustomToneId } from '@app/domains/CustomTone/CustomTone.types/CustomToneId';
import { CustomToneDTO } from '@app/domains/CustomTone/CustomTone.types/CustomToneDTO';

type ApiResponse = {
  msg: string;
  type: string;
  data?: any;
};

const log = new Logger({ name: 'tone-id' });

const updateToneSchema = object({
  projectId: string().required('Project ID is required'),
  name: string(),
  style: string(),
  summary: string(),
  userExamples: array().of(string().required('valid user examples are required')),
}).test(
  'requireAtLeastOne',
  'Please provide at least one field to update',
  (value) =>
    !!(
      value.name ||
      value.style ||
      value.summary ||
      (value.userExamples && value.userExamples.length > 0)
    )
);

export default async function handler(req: NextApiRequest, res: NextApiResponse<ApiResponse>) {
  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({
        msg: 'Unauthorized',
        type: responseTypes.UNAUTHORIZED,
      });
    }

    const { id } = req.query;

    if (req.method !== 'PATCH' && req.method !== 'DELETE') {
      return res
        .status(405)
        .json({ msg: 'Method not allowed', type: responseTypes.UNSUPPORTED_METHOD });
    }

    const customTone =
      typeof id === 'string' && id
        ? await CustomToneService.findCustomToneById(id as CustomToneId)
        : null;

    if (!customTone) {
      return sendAccessError(res, { type: 'not_found' });
    }

    if (req.method === 'PATCH') {
      const validatedBody = await updateToneSchema.validate(req.body);
      log.info('Validated update request body', { body: validatedBody });

      const { projectId, name, style, summary, userExamples } = validatedBody;

      const access = await checkResourceAccess({
        projectId,
        resource: customTone,
        userId: user.id as UserId,
      });

      if (access.type !== 'success') {
        return sendAccessError(res, access);
      }

      const updates: Partial<Pick<CustomToneDTO, 'name' | 'style' | 'summary' | 'userExamples'>> =
        {};

      if (name) updates.name = name;
      if (style) updates.style = style;
      if (summary) updates.summary = summary;
      if (userExamples) updates.userExamples = userExamples;

      const updatedTone = await CustomToneService.updateCustomTone({
        customToneId: customTone.id,
        projectId: customTone.projectId,
        ...updates,
      });

      return res.status(200).json({
        msg: 'Custom tone updated successfully',
        type: responseTypes.SUCCESS,
        data: updatedTone,
      });
    }

    const { projectId } = req.query;

    if (!projectId || typeof projectId !== 'string') {
      return res.status(400).json({
        msg: 'Project ID is required',
        type: responseTypes.BAD_REQUEST,
      });
    }

    const access = await checkResourceAccess({
      projectId,
      resource: customTone,
      userId: user.id as UserId,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    await CustomToneService.deleteCustomTone({
      customToneId: customTone.id,
      projectId: customTone.projectId,
    });

    return res.status(200).json({
      msg: 'Custom tone deleted successfully',
      type: responseTypes.SUCCESS,
    });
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
    responseLimit: '5mb',
  },
};
