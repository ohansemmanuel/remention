import { AxiosError } from 'axios';

import { responseTypes } from '@app/constants/server';
import { isRecord } from '@app/utils/isRecord';

/**
 * The server's explanation when a request hit a feature this server has not configured
 * (HTTP 503 `feature_disabled`), or null for any other error.
 */
export const getFeatureDisabledErrorMessage = (error: unknown): string | null => {
  if (!(error instanceof AxiosError)) return null;

  const data: unknown = error.response?.data;

  if (!isRecord(data) || data.type !== responseTypes.FEATURE_DISABLED) return null;

  return typeof data.message === 'string' ? data.message : null;
};
