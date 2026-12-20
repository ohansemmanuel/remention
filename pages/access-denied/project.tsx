import { useRouter } from 'next/router';

import { ROUTES } from '@app/constants/routes';
import { Layout } from '@app/ui-lib/components/Layout';
import { Stack, Title, Text, Center, Box, Space } from '@mantine/core';
import { RiveEmptyState } from '@app/ui-lib/components/Rive/RiveEmptyState';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
// import { TextButton } from '@app/ui-lib/components/TextButton';

const NoProjectAccess = () => {
  const router = useRouter();

  const handleBackToHomepage = () => {
    router.push(ROUTES.home);
  };

  return (
    <Layout variant="static_action" withPoweredBy={false}>
      <Center h="60vh">
        <Stack spacing="sm" align="center">
          <Box w={300} h={200}>
            <RiveEmptyState animation="lock_open" />
          </Box>

          <Title order={1}>Access denied</Title>
          <Text color="dimmed" align="start" ta="center" size="sm">
            Please contact your workspace admin to request access to this project
          </Text>

          <Space h="xl" />

          <Stack spacing={4} align="center">
            <TranslucentButton onClick={handleBackToHomepage}>Back to homepage</TranslucentButton>
            {/* TODO: add this back in when we have a way to create a new workspace - so invited users with no more project access can create their personal workspace  */}
            {/* <Text size="sm" color="dimmed">
              - or -
            </Text>
            <TextButton color="blue">
              Create new workspace
            </TextButton> */}
          </Stack>
        </Stack>
      </Center>
    </Layout>
  );
};
export default NoProjectAccess;
