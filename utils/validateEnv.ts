import { Logger } from 'tslog';

import {
  CORE_ENV_VARS,
  OPTIONAL_FEATURES,
  OPTIONAL_FEATURE_KEYS,
  GEMINI_API_KEY_ALIASES,
} from '@app/constants/features';

import { isBillingEnabled } from './isBillingEnabled';
import { getMissingEnvVars } from './features/flags';
import { getSignupMode, getInvalidSignupAllowlistEntries } from './signupAllowlist';

const logger = new Logger({ name: 'env' });

/**
 * Safely parse environment variables
 * @param key The key
 * @param defaultValue An optional default value if the environment variable does not exist
 */
export function validateEnv<T extends string = string>(
  key: keyof NodeJS.ProcessEnv,
  defaultValue?: T
): T {
  const value = process.env[key] as T | undefined;

  if (!value) {
    if (typeof defaultValue !== 'undefined') {
      return defaultValue;
    }
    throw new Error(`${key} is not defined in environment variables`);
  }

  return value;
}

const isGeminiEnvVar = (envVar: string) => GEMINI_API_KEY_ALIASES.some((alias) => alias === envVar);

/**
 * Core env vars that are not set. Gemini counts as set when any of its aliases is.
 */
export const getMissingCoreEnvVars = (): string[] =>
  Object.values(CORE_ENV_VARS)
    .flat()
    .filter((envVar) => {
      if (isGeminiEnvVar(envVar)) {
        return !GEMINI_API_KEY_ALIASES.some((alias) => process.env[alias]);
      }

      return !process.env[envVar];
    });

let hasLoggedEnvSummary = false;

/**
 * Explains who can sign up and how to change it, warns when anyone can sign up
 * and use the instance's API keys, and about ALLOWED_SIGNUP_EMAILS entries that
 * can never match.
 */
const logSignupSummary = () => {
  const invalidEntries = getInvalidSignupAllowlistEntries();

  if (invalidEntries.length > 0) {
    logger.warn(
      `ALLOWED_SIGNUP_EMAILS entries that are neither an email nor "@domain" are ignored: ${invalidEntries.join(
        ', '
      )}`
    );
  }

  const signupMode = getSignupMode();

  if (signupMode === 'closed') {
    logger.info(
      'Sign-up is closed: only the first account on a fresh install (the owner) and people with a workspace invite link can join. To let others sign up, set ALLOWED_SIGNUP_EMAILS (emails or @domains) or OPEN_SIGNUP=true.'
    );
  } else if (signupMode === 'allowlist') {
    logger.info(
      'Sign-up is limited to ALLOWED_SIGNUP_EMAILS. People with a workspace invite link can always join.'
    );
  } else if (!isBillingEnabled()) {
    logger.warn(
      "Sign-up is open (OPEN_SIGNUP=true) and billing is off: anyone who creates an account uses this instance's API keys. Set ALLOWED_SIGNUP_EMAILS or unset OPEN_SIGNUP to restrict sign-up."
    );
  }
};

/**
 * Logs, once per server process, which core env vars are missing and which
 * optional features are off (with the env vars that turn them on).
 * Called from `instrumentation.ts` at server start.
 */
export const logEnvSummary = () => {
  if (hasLoggedEnvSummary) {
    return;
  }

  hasLoggedEnvSummary = true;

  const missingCoreEnvVars = getMissingCoreEnvVars();

  if (missingCoreEnvVars.length > 0) {
    logger.error(
      `Missing required env vars: ${missingCoreEnvVars.join(
        ', '
      )}. The app fails wherever it needs them. See .env.example.`
    );
  }

  logSignupSummary();

  const disabledFeatures = OPTIONAL_FEATURE_KEYS.flatMap((feature) => {
    const missing = getMissingEnvVars(feature);

    return missing.length > 0
      ? [`  - ${OPTIONAL_FEATURES[feature].label} (${feature}): set ${missing.join(', ')}`]
      : [];
  });

  if (disabledFeatures.length === 0) {
    logger.info('All optional features are enabled.');
    return;
  }

  logger.info(
    [
      `${disabledFeatures.length} optional feature(s) are off. The rest of the app works without them:`,
      ...disabledFeatures,
    ].join('\n')
  );
};
