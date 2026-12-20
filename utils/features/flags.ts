import {
  FeatureFlags,
  OptionalFeature,
  OPTIONAL_FEATURES,
  OPTIONAL_FEATURE_KEYS,
} from '@app/constants/features';

const isSet = (envVar: string) => Boolean(process.env[envVar]?.trim());

/**
 * Server-only. Env vars of `feature` that are not set.
 */
export const getMissingEnvVars = (feature: OptionalFeature): string[] =>
  OPTIONAL_FEATURES[feature].envVars.filter((envVar) => !isSet(envVar));

/**
 * Server-only. A feature is enabled when all of its env vars are set.
 * On the client, use `useFeatureFlags` instead: env values are not available there.
 */
export const isFeatureEnabled = (feature: OptionalFeature): boolean =>
  getMissingEnvVars(feature).length === 0;

/**
 * Listing every feature here (instead of building the object dynamically)
 * keeps `FeatureFlags` exhaustive without type casts.
 */
const getAllFeaturesDisabled = (): FeatureFlags => ({
  xRedditMentions: false,
  mentionEnrichment: false,
  blueskySearch: false,
  redditApi: false,
  knowledgeSources: false,
  websiteSources: false,
  toneFromUrls: false,
  xIntegration: false,
  redditIntegration: false,
  slackIntegration: false,
  discordIntegration: false,
  humaniser: false,
  email: false,
  eventAnalytics: false,
  replyAnalytics: false,
  productAnalytics: false,
  objectStorage: false,
  automationPreviewImages: false,
  cloudTasks: false,
  appCheck: false,
});

/**
 * Server-only. Booleans only, so the result is safe to send to the client.
 */
export const getFeatureFlags = (): FeatureFlags => {
  const flags = getAllFeaturesDisabled();

  OPTIONAL_FEATURE_KEYS.forEach((feature) => {
    flags[feature] = isFeatureEnabled(feature);
  });

  return flags;
};
