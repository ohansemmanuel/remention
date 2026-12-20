import { tavily } from '@tavily/core';

import { OptionalFeature } from '@app/constants/features';

import { validateEnv } from './validateEnv';
import { FeatureDisabledError, isFeatureEnabled } from './features';

type TavilyFeature = Extract<OptionalFeature, 'websiteSources' | 'toneFromUrls'>;

let client: ReturnType<typeof tavily> | null = null;

/**
 * Tavily client for a feature that depends on it.
 * Throws `FeatureDisabledError` when that feature's env vars are not set.
 */
export const getTavilyClient = (feature: TavilyFeature) => {
  if (!isFeatureEnabled(feature)) {
    throw new FeatureDisabledError(feature);
  }

  client ??= tavily({ apiKey: validateEnv('TAVILY_API_KEY') });

  return client;
};
