/**
 * Public (client-side) identifiers for optional third-party services.
 * Each integration is disabled when its env var is not set.
 */
export const TINYBIRD_TRACKER_TOKEN = process.env.NEXT_PUBLIC_TINYBIRD_TRACKER_TOKEN ?? '';

export const CRISP_WEBSITE_ID = process.env.NEXT_PUBLIC_CRISP_WEBSITE_ID ?? '';

export const COOKIEYES_SITE_ID = process.env.NEXT_PUBLIC_COOKIEYES_SITE_ID ?? '';

export const FACEBOOK_PIXEL_ID = process.env.NEXT_PUBLIC_FACEBOOK_PIXEL_ID ?? '';
