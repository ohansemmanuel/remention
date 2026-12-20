import crypto from 'crypto';

import { validateEnv } from '@app/utils/validateEnv';

/**
 * Signs an automation ID so only the preview image job can open its screenshot page
 * (`pages/automation/_DO_NOT_EXPOSE_TO_CLIENT__SCREENSHOT_VIEWS/[id].tsx`).
 * Server-only.
 */
export const getAutomationScreenshotToken = (automationId: string) =>
  crypto
    .createHmac('sha256', validateEnv('COOKIE_SECRET_CURRENT'))
    .update(`automation-screenshot:${automationId}`)
    .digest('hex');

export const isValidAutomationScreenshotToken = (automationId: string, token: unknown) => {
  if (typeof token !== 'string') {
    return false;
  }

  const expected = Buffer.from(getAutomationScreenshotToken(automationId));
  const received = Buffer.from(token);

  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
};
