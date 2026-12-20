import { Stack, Title, Text } from '@mantine/core';
import { useDisclosure, useSessionStorage } from '@mantine/hooks';

import { SESSION_STORAGE_KEYS } from '@app/constants/ui';
import { Layout } from '@app/ui-lib/components/Layout/Layout';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { EmptyProject } from '@app/domains/Project/Project.components/EmptyProject';
import { WorkspaceUsage } from '@app/domains/Workspace/Workspace.types/WorkspaceUsage';
import { SubtleGradientContainer } from '@app/ui-lib/components/SubtleGradientContainer';
import { CreateNewProjectPopup } from '@app/domains/Project/Project.components/CreateNewProject/popup';

import { OnboardingMessagePopup } from './OnboardingMessagePopup';

export const OnboardingOverview = ({
  workspace,
  workspaces,
  workspaceUsage,
}: {
  workspace: Workspace;
  workspaces: Workspace[];
  workspaceUsage: WorkspaceUsage;
}) => {
  const [hasSeenWelcome, setHasSeenWelcome] = useSessionStorage({
    key: SESSION_STORAGE_KEYS.hasSeenOnboardingMessage,
    defaultValue: false,
  });

  const [
    showCreateNewProjectPopup,
    { open: openCreateNewProjectPopup, close: closeCreateNewProjectPopup },
  ] = useDisclosure();
  const [showWelcomePopup, { open: openWelcomePopup, close: closeWelcomePopup }] = useDisclosure();

  return (
    <>
      <OnboardingMessagePopup
        isOpen={showWelcomePopup}
        onClose={closeWelcomePopup}
        onGetStarted={() => {
          setHasSeenWelcome(true);
          openCreateNewProjectPopup();
        }}
      />

      <CreateNewProjectPopup
        workspace={workspace}
        isOpen={showCreateNewProjectPopup}
        onClose={closeCreateNewProjectPopup}
        maxKeywords={workspaceUsage.maxKeywords}
        subscriptionTier={
          workspace.subscription.type === 'PAID_TIER' ? workspace.subscription.tier : undefined
        }
      />

      <Layout variant="app" flush projects={[]} workspace={workspace} workspaces={workspaces}>
        <SubtleGradientContainer.Header mih="15vh">
          <Stack spacing="xs">
            <Title order={1} align="center">
              Overview
            </Title>
            <Text size="sm" color="dimmed">
              Your generated replies and distribution across platforms
            </Text>
          </Stack>
        </SubtleGradientContainer.Header>

        <SubtleGradientContainer.Body px="xl">
          <EmptyProject
            onClick={() => {
              if (!hasSeenWelcome) {
                openWelcomePopup();
              } else {
                openCreateNewProjectPopup();
              }
            }}
          />
        </SubtleGradientContainer.Body>
      </Layout>
    </>
  );
};
