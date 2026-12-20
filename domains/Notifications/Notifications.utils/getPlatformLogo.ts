import { GOOGLE_FAVICON_URL } from '@app/constants/ui';
import { platforms } from '@app/domains/Mention/Mention.constants/platforms';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';

import { assertNever } from '@app/utils/assertNever';

export const getPlatformLogo = (platform: MentionPlatform, size = 16) => {
  const brand = platforms.find((p) => p.type === platform);

  if (!brand) return null;

  switch (platform) {
    case 'x':
      return `${GOOGLE_FAVICON_URL}${platform}.com&sz=${size}`;
    case 'linkedin':
      return `${GOOGLE_FAVICON_URL}${platform}.com&sz=${size}`;
    case 'reddit':
      return `${GOOGLE_FAVICON_URL}${platform}.com&sz=${size}`;
    case 'threads':
      return `${GOOGLE_FAVICON_URL}${platform}.net&sz=${size}`;
    case 'bsky':
      return `${GOOGLE_FAVICON_URL}${platform}.app&sz=${size}`;
    case 'facebook':
      return `${GOOGLE_FAVICON_URL}${platform}.com&sz=${size}`;
    case 'tiktok':
      return `${GOOGLE_FAVICON_URL}${platform}.com&sz=${size}`;
    case 'instagram':
      return `${GOOGLE_FAVICON_URL}${platform}.com&sz=${size}`;
    case 'youtube':
      return `${GOOGLE_FAVICON_URL}youtube.com&sz=${size}`;
    default:
      return assertNever(platform);
  }
};
