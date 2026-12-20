import { Logger } from 'tslog';

import { OptionalFeature, OPTIONAL_FEATURES } from '@app/constants/features';

const logger = new Logger({ name: 'features' });

const loggedFeatures = new Set<OptionalFeature>();

/**
 * Warns once per server process that an optional feature was skipped
 * because it is not configured, instead of on every call.
 */
export const logFeatureDisabledOnce = (feature: OptionalFeature) => {
  if (loggedFeatures.has(feature)) {
    return;
  }

  loggedFeatures.add(feature);

  const { label, envVars, whenDisabled } = OPTIONAL_FEATURES[feature];

  logger.warn(`${label} is not configured (set ${envVars.join(', ')}). ${whenDisabled}`);
};
