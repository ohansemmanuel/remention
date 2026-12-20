import {
  em,
  Box,
  Text,
  Stack,
  Group,
  BoxProps,
  useMantineTheme,
  getBreakpointValue,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import React, { PropsWithChildren } from 'react';

type StoryProps = PropsWithChildren<{
  name?: string;
  video?: string;
  image?: string;
  bg?: string;
}>;

export const Story = ({ children, bg, image, video }: StoryProps) => {
  const theme = useMantineTheme();
  const sm = getBreakpointValue(theme.breakpoints.sm);
  const isMobileViewport = useMediaQuery(`(max-width: ${em(sm)})`);

  return (
    <Box
      sx={(theme) => ({
        height: '100%',
        position: 'relative',
        backgroundSize: '80%',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'bottom',
        borderRadius: theme.radius.lg,
        backgroundColor: bg || theme.colors.dark[6],
        backgroundImage: image ? `url(${image})` : undefined,
        width: isMobileViewport ? '300px !important' : '400px !important',
      })}
    >
      {video && (
        <video
          autoPlay
          loop
          muted
          style={{
            zIndex: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            position: 'absolute',
          }}
        >
          <source src={video} type="video/mp4" />
        </video>
      )}
      <Stack
        spacing={0}
        h="100%"
        sx={{
          position: 'relative',
          zIndex: 1,
        }}
      >
        {children}
      </Stack>
    </Box>
  );
};

const Title = ({ children, ...props }: PropsWithChildren<BoxProps>) => (
  <Text
    fw={900}
    fz="2rem"
    lh="2.2rem"
    c="pink.1"
    sx={{
      textTransform: 'uppercase',
    }}
    {...props}
  >
    {children}
  </Text>
);

const Description = ({ children, ...props }: PropsWithChildren<BoxProps>) => (
  <Text size="md" c="gray.5" fw={500} lh="1.5rem" {...props}>
    {children}
  </Text>
);

const Content = ({ children, ...props }: PropsWithChildren<BoxProps>) => (
  <Box sx={{ flex: 1 }} {...props}>
    {children}
  </Box>
);

const Actions = ({ children, ...props }: PropsWithChildren<BoxProps>) => (
  <Group position="apart" mb="sm" p="md" {...props}>
    {children}
  </Group>
);

Story.Title = Title;
Story.Description = Description;
Story.Content = Content;
Story.Actions = Actions;
