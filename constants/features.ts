/**
 * Optional features and the env vars that switch them on.
 *
 * This file is safe to import on the client: it only holds env var NAMES,
 * never their values. Read the values server-side with `isFeatureEnabled`
 * (`utils/features`), and on the client with `useFeatureFlags`.
 *
 * A feature is enabled when every env var in `envVars` is set.
 */

export type OptionalFeatureDefinition = {
  label: string;
  /**
   * What the feature does, written for the person self-hosting the app
   */
  description: string;
  /**
   * What happens while the feature is off
   */
  whenDisabled: string;
  envVars: readonly string[];
  /**
   * Where to get the keys
   */
  setupUrl: string;
};

/**
 * Checks each definition against `OptionalFeatureDefinition` while keeping
 * the literal keys, so `OptionalFeature` stays a union of feature names.
 */
const defineOptionalFeatures = <Features extends Record<string, OptionalFeatureDefinition>>(
  features: Features
) => features;

export const OPTIONAL_FEATURES = defineOptionalFeatures({
  xRedditMentions: {
    label: 'X and Reddit mentions',
    description: 'Finds mentions on X and Reddit with Tavily search. Exa does not index them.',
    whenDisabled: 'X and Reddit are not searched. Every other platform still works.',
    envVars: ['TAVILY_API_KEY'],
    setupUrl: 'https://app.tavily.com',
  },
  mentionEnrichment: {
    label: 'Mention enrichment',
    description: 'Adds author, engagement and media details to mentions with BrightData.',
    whenDisabled: 'Mentions are saved with the details the search provider returned.',
    envVars: ['BRIGHT_DATA_API_KEY'],
    setupUrl: 'https://brightdata.com/cp/setting/users',
  },
  blueskySearch: {
    label: 'Bluesky search',
    description: "Searches Bluesky with its own API, using a Bluesky account's app password.",
    whenDisabled: 'Bluesky mentions are found with Exa instead.',
    envVars: ['BLUESKY_HANDLE', 'BLUESKY_APP_PASSWORD'],
    setupUrl: 'https://bsky.app/settings/app-passwords',
  },
  redditApi: {
    label: 'Reddit API',
    description:
      'Reads Reddit posts and comments for mention enrichment, subreddit triggers and the Reddit karma builder.',
    whenDisabled: 'Reddit mentions are not enriched and subreddit triggers are unavailable.',
    envVars: ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET'],
    setupUrl: 'https://www.reddit.com/prefs/apps',
  },
  knowledgeSources: {
    label: 'Knowledge sources',
    description: 'Lets you add text sources that ground AI replies, stored in Upstash Vector.',
    whenDisabled: 'Sources are unavailable and AI replies skip source search.',
    envVars: ['UPSTASH_VECTOR_REST_URL', 'UPSTASH_VECTOR_REST_TOKEN'],
    setupUrl: 'https://console.upstash.com/vector',
  },
  websiteSources: {
    label: 'Website sources',
    description: 'Crawls your website with Tavily and stores it in Upstash Vector.',
    whenDisabled: 'Website sources are unavailable. Text sources still work.',
    envVars: ['UPSTASH_VECTOR_REST_URL', 'UPSTASH_VECTOR_REST_TOKEN', 'TAVILY_API_KEY'],
    setupUrl: 'https://app.tavily.com',
  },
  toneFromUrls: {
    label: 'Custom tone from URLs',
    description: 'Builds a custom tone from articles you link, extracted with Tavily.',
    whenDisabled: 'Custom tones can still be created from pasted text.',
    envVars: ['TAVILY_API_KEY'],
    setupUrl: 'https://app.tavily.com',
  },
  xIntegration: {
    label: 'X account connection',
    description: 'Connect X accounts to post replies in one click and from automations.',
    whenDisabled: 'X accounts cannot be connected. Replies can still be copied.',
    envVars: ['NEXT_PUBLIC_X_CLIENT_ID', 'X_CLIENT_SECRET', 'NEXT_PUBLIC_X_REDIRECT_URI'],
    setupUrl: 'https://developer.x.com/en/portal/dashboard',
  },
  redditIntegration: {
    label: 'Reddit account connection',
    description: 'Connect Reddit accounts to post replies in one click and from automations.',
    whenDisabled: 'Reddit accounts cannot be connected. Replies can still be copied.',
    envVars: [
      'NEXT_PUBLIC_REDDIT_CLIENT_ID',
      'REDDIT_CLIENT_SECRET',
      'NEXT_PUBLIC_REDDIT_REDIRECT_URI',
    ],
    setupUrl: 'https://www.reddit.com/prefs/apps',
  },
  slackIntegration: {
    label: 'Slack notifications',
    description: 'Connect Slack channels to get mention notifications.',
    whenDisabled: 'Slack channels cannot be connected.',
    envVars: [
      'NEXT_PUBLIC_SLACK_CLIENT_ID',
      'SLACK_CLIENT_SECRET',
      'NEXT_PUBLIC_SLACK_REDIRECT_URI',
    ],
    setupUrl: 'https://api.slack.com/apps',
  },
  discordIntegration: {
    label: 'Discord notifications',
    description: 'Connect Discord channels to get mention notifications.',
    whenDisabled: 'Discord channels cannot be connected.',
    envVars: [
      'NEXT_PUBLIC_DISCORD_CLIENT_ID',
      'DISCORD_CLIENT_SECRET',
      'NEXT_PUBLIC_DISCORD_REDIRECT_URI',
      'DISCORD_BOT_TOKEN',
    ],
    setupUrl: 'https://discord.com/developers/applications',
  },
  humaniser: {
    label: 'AI humaniser',
    description: 'Rewrites replies with AI-Text-Humanizer.com so they read more naturally.',
    whenDisabled: 'Automatic humanising returns the text unchanged. Manual mode still works.',
    envVars: ['AI_TEXT_HUMANIZER_EMAIL', 'AI_TEXT_HUMANIZER_PASSWORD'],
    setupUrl: 'https://ai-text-humanizer.com',
  },
  email: {
    label: 'Email',
    description: 'Sends email digests and credit notifications through Postmark.',
    whenDisabled: 'No emails are sent. Invites still work through the invite link.',
    envVars: ['POSTMARK_SERVER_TOKEN', 'EMAIL_FROM_ADDRESS'],
    setupUrl: 'https://account.postmarkapp.com/servers',
  },
  eventAnalytics: {
    label: 'Event analytics',
    description: 'Logs mention and credit events to Axiom. Powers the stats in email digests.',
    whenDisabled: 'Events are not logged and email digest stats are empty.',
    envVars: ['AXIOM_API_TOKEN'],
    setupUrl: 'https://app.axiom.co',
  },
  replyAnalytics: {
    label: 'Reply analytics',
    description: 'Records generated replies in Tinybird. Powers the charts on the overview page.',
    whenDisabled: 'Overview charts are unavailable.',
    envVars: ['TINYBIRD_API_KEY'],
    setupUrl: 'https://app.tinybird.co',
  },
  productAnalytics: {
    label: 'Product analytics',
    description: 'Sends page views and product events to PostHog.',
    whenDisabled: 'No product analytics are collected.',
    envVars: ['NEXT_PUBLIC_POSTHOG_KEY', 'NEXT_PUBLIC_POSTHOG_HOST'],
    setupUrl: 'https://app.posthog.com/project/settings',
  },
  objectStorage: {
    label: 'Object storage',
    description:
      'S3-compatible storage (e.g. Cloudflare R2) for large workflow payloads and automation preview images.',
    whenDisabled:
      'Workflow payloads are kept in Upstash Redis and automation preview images are not generated.',
    envVars: [
      'STORAGE_ENDPOINT',
      'STORAGE_BASE_URL',
      'STORAGE_ACCESS_KEY_ID',
      'STORAGE_SECRET_ACCESS_KEY',
    ],
    setupUrl: 'https://developers.cloudflare.com/r2/api/s3/tokens',
  },
  automationPreviewImages: {
    label: 'Automation preview images',
    description:
      'Screenshots each automation with a Browserless-compatible headless browser and stores the image in object storage, for the automation cards.',
    whenDisabled: 'Automation cards show a plain placeholder instead of a preview image.',
    envVars: [
      'BROWSERLESS_URL',
      'BROWSERLESS_TOKEN',
      'STORAGE_ENDPOINT',
      'STORAGE_BASE_URL',
      'STORAGE_ACCESS_KEY_ID',
      'STORAGE_SECRET_ACCESS_KEY',
    ],
    setupUrl: 'https://docs.browserless.io/rest-apis/screenshot-api',
  },
  cloudTasks: {
    label: 'Google Cloud Tasks',
    description:
      'Queues login tracking in Cloud Tasks, authenticated with Vercel OIDC. Every other background job runs on Upstash Workflow.',
    whenDisabled: 'Login tracking goes through QStash (straight to its handler in development).',
    envVars: [
      'GCP_PROJECT_ID',
      'GCP_PROJECT_NUMBER',
      'GCP_SERVICE_ACCOUNT_EMAIL',
      'GCP_SERVICE_ACCOUNT_AUDIENCE',
      'GCP_WORKLOAD_IDENTITY_POOL_ID',
      'GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID',
    ],
    setupUrl: 'https://vercel.com/docs/oidc/gcp',
  },
  appCheck: {
    label: 'Firebase App Check',
    description: 'Protects Firebase from abuse with reCAPTCHA v3.',
    whenDisabled: 'App Check is not initialised.',
    envVars: ['NEXT_PUBLIC_FIREBASE_CAPTCHA_PUBLIC_KEY'],
    setupUrl: 'https://firebase.google.com/docs/app-check/web/recaptcha-provider',
  },
} as const);

export type OptionalFeature = keyof typeof OPTIONAL_FEATURES;

export type FeatureFlags = Record<OptionalFeature, boolean>;

export const OPTIONAL_FEATURE_KEYS = Object.keys(OPTIONAL_FEATURES).filter(
  (key): key is OptionalFeature => key in OPTIONAL_FEATURES
);

/**
 * Mention platforms that need an optional feature to be searched.
 * Platforms not listed here only need core services (Exa).
 */
export const MENTION_PLATFORM_FEATURES: Record<string, OptionalFeature> = {
  x: 'xRedditMentions',
  reddit: 'xRedditMentions',
};

/**
 * Connectable accounts (Settings > Integrations, automation nodes) and the
 * feature holding their OAuth app keys. Bluesky uses app passwords, so it
 * needs no server keys and is not listed.
 */
export const INTEGRATION_FEATURES: Record<string, OptionalFeature> = {
  x: 'xIntegration',
  reddit: 'redditIntegration',
  slack: 'slackIntegration',
  discord: 'discordIntegration',
};

const findFeature = (map: Record<string, OptionalFeature>, key: string): OptionalFeature | null =>
  map[key] ?? null;

/**
 * The optional feature a mention platform depends on, or null if it only needs core services
 */
export const getMentionPlatformFeature = (platform: string) =>
  findFeature(MENTION_PLATFORM_FEATURES, platform);

/**
 * The optional feature holding an integration's OAuth app keys, or null if it needs none
 */
export const getIntegrationFeature = (integration: string) =>
  findFeature(INTEGRATION_FEATURES, integration);

/**
 * Env vars the app cannot run without. Missing ones are reported at startup.
 * Gemini also accepts GOOGLE_GENERATIVE_AI_API_KEY as an alias for GEMINI_API_KEY.
 */
export const CORE_ENV_VARS = {
  firebase: [
    'NEXT_PUBLIC_FIREBASE_API_KEY',
    'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
    'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
    'NEXT_PUBLIC_FIREBASE_APP_ID',
    'FIREBASE_SERVICE_ACCOUNT_CLIENT_EMAIL',
    'FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY',
    'COOKIE_SECRET_CURRENT',
    'COOKIE_SECRET_PREVIOUS',
  ],
  upstash: [
    'QSTASH_TOKEN',
    'QSTASH_CURRENT_SIGNING_KEY',
    'QSTASH_NEXT_SIGNING_KEY',
    'UPSTASH_REDIS_REST_URL',
    'UPSTASH_REDIS_REST_TOKEN',
  ],
  exa: ['EXA_AI_API_KEY'],
  gemini: ['GEMINI_API_KEY'],
} as const;

export const GEMINI_API_KEY_ALIASES = ['GEMINI_API_KEY', 'GOOGLE_GENERATIVE_AI_API_KEY'] as const;
