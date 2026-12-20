import { responseTypes } from '@app/constants/server';
import { OptionalFeature, OPTIONAL_FEATURES } from '@app/constants/features';

import { getMissingEnvVars } from './flags';

/**
 * JSON body for API routes of a feature that is not configured (send with status 503)
 */
export const getFeatureDisabledResponse = (feature: OptionalFeature) => {
  const { label, envVars } = OPTIONAL_FEATURES[feature];
  const message = `${label} is not configured on this server. Add ${envVars.join(
    ', '
  )} to the environment to enable it.`;

  return {
    type: responseTypes.FEATURE_DISABLED,
    feature,
    missingEnvVars: getMissingEnvVars(feature),
    message,
    // Some routes in this codebase respond with `msg` instead of `message`
    msg: message,
  };
};
