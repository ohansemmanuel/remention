import { useRouter } from 'next/router';
import { Users } from 'tabler-icons-react';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { Button, Center, Space, Stack, Text, Title, useMantineTheme } from '@mantine/core';

import { APP_NAME } from '@app/constants/app';
import { Layout } from '@app/ui-lib/components/Layout';
import { ROUTES, URL_PARAMS } from '@app/constants/routes';
import { TextButton } from '@app/ui-lib/components/TextButton';
import { ExistingUserPopup } from '@app/domains/Invites/ExistingUserPopup';

export default function Invite() {
  const router = useRouter();
  const theme = useMantineTheme();
  const isMobile = useMediaQuery(`(max-width: ${theme.breakpoints.md})`);
  const [showExistingUserPopup, { open: openExistingUserPopup, close: closeExistingUserPopup }] =
    useDisclosure();

  /**
   * TODO: fetch actual workspace data
   * If workspace with invite code not found, show an invalid invite code error
   * Otherwise, redirect to the signup page with the invite code
   */

  return (
    <Layout variant="static_action" withPoweredBy={false}>
      <Center mih="50vh">
        <Stack spacing="sm" align="center">
          <Users size={150} color={theme.colors.gray[7]} />
          <Title order={1} size={isMobile ? 'h3' : 'h2'}>
            Workspace Invite
          </Title>
          <Text color="dimmed" align="center">
            You&apos;ve been invited to join a {APP_NAME} workspace
          </Text>

          <Space h="xl" />
          <Space h="xl" />

          <Button
            fullWidth
            component="a"
            href={`${ROUTES.signup}?${URL_PARAMS.signup.inviteCode}=${router.query.code}`}
          >
            Sign up to continue
          </Button>

          <TextButton onClick={openExistingUserPopup}>I already have an account</TextButton>
        </Stack>
      </Center>

      <ExistingUserPopup
        isOpen={showExistingUserPopup}
        onClose={closeExistingUserPopup}
        inviteCode={router.query.code as string}
      />
    </Layout>
  );
}
