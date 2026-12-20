import React from 'react';
import { Center, Container, Loader, Text } from '@mantine/core';

export const SigningOutContainer = () => (
  <Container
    size="xl"
    mt="lg"
    sx={{
      height: '100%',
      background: 'rgb(5, 5, 10)',
    }}
  >
    <Center
      sx={{
        height: '80%',
      }}
    >
      <Text size="xl" mr="md">
        Signing out ...
      </Text>
      <Loader size="sm" />
    </Center>
  </Container>
);
