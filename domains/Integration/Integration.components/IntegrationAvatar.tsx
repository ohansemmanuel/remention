import { Avatar, AvatarProps } from '@mantine/core';
import { assertNever } from '@app/utils/assertNever';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';

import { IntegrationProvider } from '../Integration.types/IntegrationProvider';

export const IntegrationAvatar = ({
  integration,
  size = 'md',
}: {
  integration: IntegrationProvider;
  size?: AvatarProps['size'];
}) => {
  switch (integration) {
    case 'slack':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}${integration}.com`} />;

    case 'reddit':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}${integration}.com`} />;

    case 'discord':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}${integration}.com`} />;

    case 'x':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}${integration}.com`} />;

    case 'bsky':
      return <Avatar size={size} radius="50%" src={`${GOOGLE_FAVICON_URL}bsky.app`} />;

    default:
      return assertNever(integration);
  }
};
