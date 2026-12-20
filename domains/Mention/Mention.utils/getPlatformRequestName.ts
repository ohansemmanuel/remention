import { assertNever } from '@app/utils/assertNever';

import { MentionPlatform } from '../Mention.types/Mention';

export const getPlatformRequestName = (platform: MentionPlatform) => {
  switch (platform) {
    case 'bsky':
      return 'bluesky';

    case 'linkedin':
      return 'linkedin';

    case 'reddit':
      return 'reddit';

    case 'threads':
      return 'threads';

    case 'x':
      return 'twitter';

    case 'facebook':
      return 'facebook';

    case 'tiktok':
      return 'tiktok';

    case 'instagram':
      return 'instagram';

    case 'youtube':
      return 'youtube';

    default:
      return assertNever(platform);
  }
};
