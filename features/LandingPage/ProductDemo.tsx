import React from 'react';
import { Box, Container, Space, Stack } from '@mantine/core';

type Props = {
  isMobileViewport: boolean;
};

export default function ProductDemo({ isMobileViewport }: Props) {
  return (
    <Container fluid p={0} size="lg" w="100%">
      <Stack px="lg" align="center">
        <Box
          sx={(t) => ({
            position: 'relative',
            width: isMobileViewport ? '100%' : '80%',
            maxWidth: '1200px',
            '&::before': {
              content: '""',
              position: 'absolute',
              inset: '-2px',
              borderRadius: t.radius.xl,
              padding: '2px',
              WebkitMaskComposite: 'xor',
              maskComposite: 'exclude',
              pointerEvents: 'none',
            },
          })}
        >
          <Box
            component="iframe"
            src="https://www.youtube.com/embed/d_-YPJoM55Q?autoplay=1&mute=1"
            title="Product Demo Video"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            sx={(t) => ({
              display: 'block',
              margin: '0 auto',
              width: '100%',
              aspectRatio: '16/9',
              borderRadius: t.radius.xl,
              border: 0,
            })}
          />
        </Box>
        <Space h="md" />
        <Space h="md" />
      </Stack>
    </Container>
  );
}
