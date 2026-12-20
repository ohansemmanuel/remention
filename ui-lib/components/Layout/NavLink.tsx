import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Group, Indicator, Text, rem } from '@mantine/core';

import { MotionUnstyledButton } from '../MotionUnstyledButton';

type NavLinkProps = {
  icon: React.ReactNode;
  label: string;
  pathWithoutEnv: string;
  highlight?: boolean;
  highlightLabel?: string;
  onClick?: () => void;
  isExternal?: boolean;
  externalHref?: string;
};

export const NavLink = ({
  icon,
  label,
  pathWithoutEnv,
  highlight = false,
  highlightLabel = 'New',
  onClick,
  isExternal = false,
  externalHref = '',
}: NavLinkProps) => {
  const router = useRouter();
  const [workspace, project] = [
    router.query.workspace?.toString(),
    router.query.project?.toString(),
  ];

  // Get the current path without "/:workspace/:project" prefixes
  const currentPath = router.asPath.split('/').slice(3).join('/');

  // Get the base path without "/:workspace/:project" prefixes
  const basePath = pathWithoutEnv
    .replace('/:workspace', '')
    .replace('/:project/', '')
    .replace('/', '');

  // Check if current path starts with the base path
  const isActive = currentPath.startsWith(basePath);

  const getHref = () => {
    if (isExternal && externalHref) {
      return externalHref;
    }

    // If we have both workspace and project in the URL, use them
    if (workspace && project && pathWithoutEnv.includes(':workspace')) {
      return pathWithoutEnv.replace(':workspace', workspace).replace(':project', project);
    }

    if (pathWithoutEnv === '#') {
      return '#';
    }

    return '/onboarding';
  };

  const LinkContent = (
    <Group spacing={rem(15)} align="center">
      {icon}
      <Text
        fw={600}
        sx={{
          fontSize: rem(13),
        }}
      >
        {label}
      </Text>
    </Group>
  );

  return (
    <Link
      href={getHref()}
      passHref
      style={{
        textDecoration: 'none',
      }}
      {...(isExternal && {
        target: '_blank',
        rel: 'noopener noreferrer',
      })}
    >
      <MotionUnstyledButton
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        sx={(theme) => {
          const activeStyles = {
            opacity: 1,
            color: theme.colors.pink[7],
            ':hover': {
              background: 'black',
            },
          };

          return {
            display: 'block',
            width: '100%',
            opacity: 0.7,
            fontWeight: 500,
            padding: theme.spacing.xs,
            borderRadius: theme.radius.sm,
            color: theme.colorScheme === 'dark' ? theme.colors.dark[0] : theme.black,

            '&:hover': activeStyles,

            ...(isActive ? activeStyles : {}),
          };
        }}
        onClick={onClick}
      >
        {highlight ? (
          <Indicator size={15} color="pink" mr={rem(7)} label={highlightLabel}>
            {LinkContent}
          </Indicator>
        ) : (
          LinkContent
        )}
      </MotionUnstyledButton>
    </Link>
  );
};
