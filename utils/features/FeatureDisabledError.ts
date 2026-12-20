import { OptionalFeature, OPTIONAL_FEATURES } from '@app/constants/features';

/**
 * Thrown by an optional service's entrypoint when its env vars are not set.
 * Callers either catch it and degrade, or map it to an API response with
 * `getFeatureDisabledResponse`.
 */
export class FeatureDisabledError extends Error {
  constructor(public feature: OptionalFeature) {
    const { label, envVars } = OPTIONAL_FEATURES[feature];

    super(`${label} is not configured. Set ${envVars.join(', ')} to enable it.`);
    this.name = 'FeatureDisabledError';
  }
}
