import { Box, Text, ThemeIcon } from '@mantine/core';
import React, { PropsWithChildren } from 'react';

import { FadeInView } from '@app/ui-lib/components/FadeInView';

type FeatureBoxProps = {
  bg?: string;
  title: string;
  description: string;
  icon?: React.ReactNode;
  image?: React.ReactNode;
  isMobileViewport: boolean;
  size: 'normal' | 'large';
};

export const FeatureBox = ({
  bg,
  size,
  title,
  children,
  icon = null,
  image = null,
  description,
  isMobileViewport,
}: PropsWithChildren<FeatureBoxProps>) => (
  <FadeInView
    p={isMobileViewport ? 'lg' : 'xl'}
    sx={(t) => ({
      cursor: 'pointer',
      position: 'relative',
      borderRadius: t.radius.lg,
      background: bg ?? t.colors.dark[9],
      flex: size === 'large' ? '2 1 0' : '1 1 0',
    })}
    whileHover={{
      scale: 0.95,
    }}
    key={title}
  >
    <Box
      sx={{
        inset: 0,
        opacity: 0.05,
        position: 'absolute',
        background: "url('/images/noise.png') center center repeat",
      }}
    />

    <ThemeIcon size="xl" radius="50%" color="pink.9">
      {icon}
    </ThemeIcon>

    <Text
      mt="lg"
      color="pink.1"
      sx={{
        fontWeight: 700,
        fontSize: '1.5rem',
      }}
    >
      {title}
    </Text>

    <Text size="md" opacity={0.6} mt="xs">
      {description}
    </Text>

    <Box my="xl">{image || children}</Box>
  </FadeInView>
);
