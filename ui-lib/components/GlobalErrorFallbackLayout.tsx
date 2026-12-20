import React from 'react';
import { AlertCircle } from 'tabler-icons-react';
import { Button, Text, Center, Space, Stack, Title } from '@mantine/core';

import { Layout } from './Layout';

export const GlobalErrorFallbackLayout = () => (
  <Layout variant="static_action" withPoweredBy={false}>
    <Center
      sx={{
        height: '90%',
      }}
    >
      <Stack align="center">
        <AlertCircle size={120} color="grey" />
        <Title order={1}>Unexpected error</Title>

        <Text color="dimmed">Something seems to have gone terribly wrong.</Text>

        <Button mx="auto" variant="outline" onClick={() => window.location.reload()} color="red">
          Reload page
        </Button>

        <Space h="xl" />
        <Space h="xl" />

        <Text size="sm" color="dimmed">
          P.S: If the issue persists, please contact us.
        </Text>
        {/* TODO: add contact info */}
      </Stack>
    </Center>
  </Layout>
);
