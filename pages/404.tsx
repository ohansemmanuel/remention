import { AlertCircle } from 'tabler-icons-react';
import { Stack, Title, Text, Center } from '@mantine/core';
import { Layout } from '../ui-lib/components/Layout';

const FourOhFour = () => (
  <Layout variant="static_action" withPoweredBy={false}>
    <Center h="80%">
      <Stack spacing="sm" align="center">
        <AlertCircle size={150} opacity={0.2} />
        <Title order={1}>Page not found</Title>
        <Text color="dimmed" align="start">
          Please try again later
        </Text>
      </Stack>
    </Center>
  </Layout>
);

export default FourOhFour;
