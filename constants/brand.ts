/**
 * Optional public links for this instance.
 * Each link is hidden in the UI when its env var is not set.
 */
export const DISCORD_INVITE_LINK = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL ?? '';

export const DEMO_SCHEDULE_LINK = process.env.NEXT_PUBLIC_DEMO_BOOKING_URL ?? '';

export const SOCIAL_LINKS = {
  x: process.env.NEXT_PUBLIC_SOCIAL_X_URL ?? '',
  youtube: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE_URL ?? '',
  linkedin: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN_URL ?? '',
} as const;
