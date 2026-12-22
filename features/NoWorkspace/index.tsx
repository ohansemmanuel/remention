import { useState } from 'react';
import { Box, Center, Space, Stack, Text, Title } from '@mantine/core';

import { Layout } from '@app/ui-lib/components/Layout';
import { signOutAndClearSession } from '@app/domains/Auth/Auth.utils/session';
import { RiveEmptyState } from '@app/ui-lib/components/Rive/RiveEmptyState';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';

/**
 * Shown at `/` (when the landing page is off) to a signed-in user who isn't a
 * member of any workspace, e.g. an account whose sign-up was refused or is still
 * being set up. `/onboarding` sends such users to `/`, so this page must not redirect.
 */
export const NoWorkspace = () => {
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    await signOutAndClearSession();
  };

  return (
    <Layout variant="static_action" withPoweredBy={false}>
      <Center h="60vh">
        <Stack spacing="sm" align="center">
          <Box w={300} h={200}>
            <RiveEmptyState animation="lock_open" />
          </Box>

          <Title order={1}>No workspace yet</Title>
          <Text color="dimmed" ta="center" size="sm" maw={420}>
            Your account isn&apos;t part of a workspace on this instance. If you just signed up,
            reload in a moment. Otherwise ask the administrator for access or an invite link.
          </Text>

          <Space h="xl" />

          <TranslucentButton loading={isSigningOut} onClick={handleSignOut}>
            Sign out
          </TranslucentButton>
        </Stack>
      </Center>
    </Layout>
  );
};
