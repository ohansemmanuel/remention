import { Avatar, AvatarProps } from '@mantine/core';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';
import { assertNever } from '@app/utils/assertNever';

import { MentionPlatform } from '../Mention.types/Mention';
import { platforms } from '../Mention.constants/platforms';

export const PlatformAvatar = ({
  platform,
  size = 'md',
}: {
  platform: MentionPlatform;
  size?: AvatarProps['size'];
}) => {
  const brand = platforms.find((p) => p.type === platform);

  if (!brand) return null;

  switch (platform) {
    case 'x':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}${platform}.com`} />;
    case 'linkedin':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}${platform}.com`} />;
    case 'reddit':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}${platform}.com`} />;
    case 'threads':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}${platform}.net`} />;
    case 'bsky':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}${platform}.app`} />;
    case 'facebook':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}${platform}.com`} />;
    case 'tiktok':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}${platform}.com`} />;

    case 'instagram':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}${platform}.com`} />;

    case 'youtube':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}youtube.com`} />;

    default:
      return assertNever(platform);
  }
};
