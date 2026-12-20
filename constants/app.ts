import { validateEnv } from '@app/utils/validateEnv';

const DEFAULT_APP_NAME = 'Remention';
const LOCAL_APP_URL = 'http://localhost:3000';

const trimTrailingSlashes = (url: string) => url.replace(/\/+$/, '');

/**
 * Product name shown in the UI, emails and SEO metadata.
 */
export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || DEFAULT_APP_NAME;

/**
 * Base URL for large media assets (onboarding video and images, Rive animations).
 * Defaults to '' (same origin): the files ship in `public/remention` and `public/animations`.
 * Set it to serve the same paths from a CDN or bucket instead.
 */
export const ASSETS_BASE_URL = trimTrailingSlashes(process.env.NEXT_PUBLIC_ASSETS_BASE_URL || '');

/**
 * Public support / contact email for this instance. Empty when not configured.
 */
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? '';

/**
 * Public base URL of the app, without a trailing slash.
 *
 * Resolution order:
 * 1. `NEXT_PUBLIC_APP_URL` (recommended for every deployment, required outside Vercel)
 * 2. `VERCEL_PROJECT_PRODUCTION_URL` when running on Vercel (server-side only)
 * 3. `http://localhost:3000`
 */
export const getAppUrl = (): string => {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return trimTrailingSlashes(process.env.NEXT_PUBLIC_APP_URL);
  }

  if (process.env.VERCEL_ENV && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }

  return LOCAL_APP_URL;
};

/**
 * Sender used for notification and digest emails (server-side only).
 * `EMAIL_FROM_ADDRESS` can be a bare address (`notifications@example.com`), which is
 * prefixed with the app name, or a full sender (`Acme <notifications@example.com>`).
 */
export const getEmailFromAddress = (): string => {
  const fromAddress = validateEnv('EMAIL_FROM_ADDRESS');

  return fromAddress.includes('<') ? fromAddress : `${APP_NAME} <${fromAddress}>`;
};
