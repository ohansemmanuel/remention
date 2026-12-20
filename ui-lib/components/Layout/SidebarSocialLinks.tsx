import { Fragment } from 'react';
import { BrandTwitter, BrandLinkedin } from 'tabler-icons-react';
import { Box, Group, Tooltip, ActionIcon } from '@mantine/core';

import { SOCIAL_LINKS } from '@app/constants/brand';

const sidebarSocialLinks = [
  { label: 'Follow on X', href: SOCIAL_LINKS.x, Icon: BrandTwitter },
  { label: 'Follow on LinkedIn', href: SOCIAL_LINKS.linkedin, Icon: BrandLinkedin },
].filter((link) => link.href.length > 0);

/**
 * Social links shown in the app sidebar footer. Renders nothing when no link is configured.
 */
export const SidebarSocialLinks = () => {
  if (sidebarSocialLinks.length === 0) {
    return null;
  }

  return (
    <Group position="center" spacing={4}>
      {sidebarSocialLinks.map(({ label, href, Icon }, index) => (
        <Fragment key={label}>
          {index > 0 && (
            <Box
              sx={(t) => ({
                width: 3,
                height: 3,
                borderRadius: '50%',
                background: t.colors.dark[5],
              })}
            />
          )}

          <Tooltip label={label} withArrow position="top" color="dark.6">
            <ActionIcon
              size="sm"
              radius="sm"
              variant="transparent"
              component="a"
              target="_blank"
              href={href}
              sx={(t) => ({
                color: t.colors.dark[3],
                '&:hover': {
                  color: t.colors.gray[5],
                },
              })}
            >
              <Icon size={14} />
            </ActionIcon>
          </Tooltip>
        </Fragment>
      ))}
    </Group>
  );
};
