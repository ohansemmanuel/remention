import { Logger } from 'tslog';
import { AnyObjectSchema, InferType, ValidationError } from 'yup';

import { JobName } from './types';

const log = new Logger({ name: 'job-payload' });

/**
 * Validates a job's payload. Returns null (and logs) when it is invalid, so the job
 * can return early: retrying a malformed payload would never succeed.
 */
export const validateJobPayload = async <Schema extends AnyObjectSchema>(
  job: JobName,
  schema: Schema,
  payload: unknown
): Promise<InferType<Schema> | null> => {
  try {
    return await schema.validate(payload, { abortEarly: false, stripUnknown: true });
  } catch (error) {
    if (error instanceof ValidationError) {
      log.error('Invalid job payload. Not retrying.', { job, errors: error.errors });
      return null;
    }

    throw error;
  }
};
