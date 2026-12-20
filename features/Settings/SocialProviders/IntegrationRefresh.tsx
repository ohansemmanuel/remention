import axios from 'axios';
import { getAuth } from 'firebase/auth';
import { useUser } from 'next-firebase-auth';
import { notifications } from '@mantine/notifications';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { Stack, Text, ThemeIcon, List, Box, Space } from '@mantine/core';
import { IconAlertTriangle, IconRefresh, IconCheck } from '@tabler/icons-react';

import { Item } from '@app/ui-lib/components/Item';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { ConnectedProvider } from '@app/domains/Social/Social.types/SocialProvider';
import { ConnectedIntegration } from '@app/domains/Integration/Integration.types/ConnectedIntegration';
import { getProjectConnectedProvidersQueryKey } from '@app/domains/Social/Social.api/getProjectConnectedProviders';

const DiscordIntegrationRefresh = ({
  providerDetails,
  projectId,
  workspaceId,
}: {
  providerDetails: ConnectedProvider | ConnectedIntegration;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
}) => {
  const auth = getAuth();
  const user = useUser();
  const queryClient = useQueryClient();

  const accessQuery = useQuery<{ hasFullAccess: boolean }, Error>(
    ['discord-access-check', providerDetails?.platformUserId],
    async () => {
      if (providerDetails.platform !== 'discord') return null;

      const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
      const response = await axios.get('/api/auth/discord/access-check', {
        headers: { Authorization: `Bearer ${token}` },
        params: {
          projectId,
          workspaceId,
          platformUserId: providerDetails.platformUserId,
        },
      });
      return response.data;
    },
    {
      enabled: !!providerDetails?.platformUserId && providerDetails.platform === 'discord',
    }
  );

  // Refresh mutation
  const refreshMutation = useMutation<void, Error>(
    async () => {
      if (!providerDetails?.platformUserId) return;

      const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
      await axios.post(
        '/api/auth/discord/refresh',
        {
          projectId,
          workspaceId,
          platformUserId: providerDetails.platformUserId,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
    },
    {
      onSuccess: () => {
        notifications.show({
          title: 'Success',
          message: 'Integration refreshed successfully',
          color: 'green',
        });

        accessQuery.refetch();
        queryClient.invalidateQueries(
          getProjectConnectedProvidersQueryKey(user.id as UserId, projectId)
        );
      },
      onError: () => {
        notifications.show({
          title: 'Error',
          message: 'Failed to refresh integration',
          color: 'red',
        });
      },
    }
  );

  switch (accessQuery.status) {
    case 'success': {
      const { hasFullAccess } = accessQuery.data;
      if (!hasFullAccess) {
        return (
          <>
            <Item>
              <Item.Avatar color="red">
                <IconAlertTriangle size={22} />
              </Item.Avatar>
              <Item.Content>
                <Item.Title>Channel Access Required</Item.Title>
                <Item.Description>We couldn&apos;t access your Discord channel</Item.Description>
              </Item.Content>
            </Item>

            <Stack spacing="sm" mt="xl">
              <Text size="sm" color="dimmed" fw={500}>
                This usually happens when:
              </Text>

              <Box
                p="xs"
                sx={(theme) => ({
                  borderRadius: theme.radius.sm,
                })}
              >
                <List spacing="xs" size="sm">
                  <List.Item
                    icon={
                      <ThemeIcon color="gray" size={18} radius="xl">
                        <IconCheck size={12} />
                      </ThemeIcon>
                    }
                  >
                    The channel is private and Remention needs access
                  </List.Item>
                  <List.Item
                    icon={
                      <ThemeIcon color="gray" size={18} radius="xl">
                        <IconCheck size={12} />
                      </ThemeIcon>
                    }
                  >
                    The integration permissions need to be updated
                  </List.Item>
                </List>
              </Box>

              <Stack spacing="xs" mt="xl">
                <ItemGroup title="How to fix this">
                  <Item>
                    <Item.Content>
                      <Item.Title>Go to your Discord server</Item.Title>
                    </Item.Content>
                  </Item>

                  <Item>
                    <Item.Content>
                      <Item.Title>Right-click on the channel you want to connect</Item.Title>
                    </Item.Content>
                  </Item>

                  <Item>
                    <Item.Content>
                      <Item.Title>Select 'Edit Channel' → 'Permissions'</Item.Title>
                    </Item.Content>
                  </Item>

                  <Item>
                    <Item.Content>
                      <Item.Title>Add Remention App as a member</Item.Title>
                    </Item.Content>
                  </Item>
                </ItemGroup>

                <Item>
                  <Item.Content>
                    <Item.Title>Click 'Refresh Integration' after making changes</Item.Title>
                  </Item.Content>
                </Item>
              </Stack>

              <TranslucentButton
                mt="sm"
                color="pink"
                leftIcon={<IconRefresh size={16} />}
                onClick={() => refreshMutation.mutate()}
                loading={refreshMutation.isLoading}
              >
                Refresh Integration
              </TranslucentButton>
            </Stack>

            <Space h="xl" />
          </>
        );
      }

      return null;
    }

    default:
      return null;
  }
};

export const RefreshIntegration = ({
  providerDetails,
  projectId,
  workspaceId,
}: {
  providerDetails: ConnectedProvider | ConnectedIntegration | null;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
}) => {
  if (!providerDetails) return null;

  switch (providerDetails.platform) {
    case 'discord':
      return (
        <DiscordIntegrationRefresh
          providerDetails={providerDetails}
          projectId={projectId}
          workspaceId={workspaceId}
        />
      );
    default:
      return null;
  }
};
