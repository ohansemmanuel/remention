import { Box, Container } from '@mantine/core';
import React, { ReactNode } from 'react';

export const ContentContainer = ({
  children,
  flush = false,
}: {
  children: ReactNode;
  flush?: boolean;
}) =>
  flush ? (
    <>{children}</>
  ) : (
    <Container
      size="xl"
      sx={(t) => ({
        maxHeight: '100%',
        padding: t.spacing.md,
      })}
    >
      {children}

      <Box h="md" />
    </Container>
  );
