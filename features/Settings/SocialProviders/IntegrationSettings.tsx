import { useState } from 'react';
import { titleCase } from 'title-case';
import { formatDistanceToNow } from 'date-fns';
import { IconPlus } from '@tabler/icons-react';
import { showNotification } from '@mantine/notifications';
import { Text, Stack, Title, Space, Group, ActionIcon, Tooltip, Badge } from '@mantine/core';

import { Item } from '@app/ui-lib/components/Item';
import { assertNever } from '@app/utils/assertNever';
import { LIST_VARIANT } from '@app/constants/motion';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { Error as ErrorUI } from '@app/ui-lib/components/Error';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import {
  SUPPORTED_MESSAGING_INTEGRATIONS,
  SUPPORTED_DIRECT_POSTING_SOCIAL_INTEGRATIONS,
} from '@app/domains/Social/constants';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { ConnectedProvider } from '@app/domains/Social/Social.types/SocialProvider';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { OAuthPlatform, createOAuthState } from '@app/domains/Social/Social.api/createOAuthState';
import { FeatureNotConfigured } from '@app/domains/Features/Features.components/FeatureNotConfigured';
import { useProjectConnectedProviders } from '@app/domains/Social/Social.hooks/useProjectConnectedProviders';
import { ConnectedIntegration } from '@app/domains/Integration/Integration.types/ConnectedIntegration';
import { IntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';
import { IntegrationAvatar } from '@app/domains/Integration/Integration.components/IntegrationAvatar';

import { IntegrationDetails } from './IntegrationDetails';
import { BlueskyAuthDrawer } from './BlueskyAuthDrawer';

export const IntegrationSettings = ({
  workspaceId,
  projectId,
}: {
  workspaceId: WorkspaceId;
  projectId: ProjectId;
}) => {
  const { getUnconfiguredIntegrationFeature } = useFeatureFlags();

  const [isDetailsPopupOpen, setIsDetailsPopupOpen] = useState<
    | {
        isOpen: false;
        providerDetails: null;
      }
    | {
        isOpen: true;
        providerDetails: ConnectedProvider | ConnectedIntegration;
      }
  >({
    isOpen: false,
    providerDetails: null,
  });

  const [isBlueskyAuthOpen, setIsBlueskyAuthOpen] = useState(false);

  const query = useProjectConnectedProviders(projectId);

  /**
   * The provider page loads after an API call, so open the window first (still
   * inside the click handler, or the browser blocks the popup) and point it there after
   */
  const openAuthWindow = async (getUrl: () => Promise<string>) => {
    const popup = window.open('', '_blank');

    try {
      const url = await getUrl();

      if (!popup || popup.closed || typeof popup.closed === 'undefined') {
        // Popup was blocked, redirect in same window
        window.location.href = url;
        return;
      }

      popup.location.href = url;
    } catch (error) {
      popup?.close();

      showNotification({
        color: 'red',
        title: 'Could not connect account',
        message: 'Something went wrong starting the connection. Please try again.',
      });
    }
  };

  const handleIntegrationConnect = (integration: IntegrationProvider) => {
    const getState = async (platform: OAuthPlatform) => {
      const { state } = await createOAuthState({ platform, projectId, workspaceId });

      return encodeURIComponent(state);
    };

    switch (integration) {
      case 'reddit': {
        openAuthWindow(
          async () =>
            `https://www.reddit.com/api/v1/authorize?client_id=${
              process.env.NEXT_PUBLIC_REDDIT_CLIENT_ID
            }&response_type=code&state=${await getState('reddit')}&redirect_uri=${
              process.env.NEXT_PUBLIC_REDDIT_REDIRECT_URI
            }&duration=permanent&scope=identity submit edit`
        );
        return;
      }

      case 'slack': {
        openAuthWindow(
          async () =>
            `https://slack.com/oauth/v2/authorize?client_id=${
              process.env.NEXT_PUBLIC_SLACK_CLIENT_ID
            }&scope=incoming-webhook&redirect_uri=${
              process.env.NEXT_PUBLIC_SLACK_REDIRECT_URI
            }&state=${await getState('slack')}`
        );
        return;
      }

      case 'discord': {
        openAuthWindow(
          async () =>
            `https://discord.com/api/oauth2/authorize?client_id=${
              process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID
            }&response_type=code&state=${await getState('discord')}&redirect_uri=${
              process.env.NEXT_PUBLIC_DISCORD_REDIRECT_URI
            }&scope=bot+guilds+webhook.incoming+guilds&permissions=3072`
        );
        return;
      }

      case 'x': {
        openAuthWindow(async () => {
          const { state, codeChallenge } = await createOAuthState({
            platform: 'x',
            projectId,
            workspaceId,
          });

          if (!codeChallenge) {
            throw new Error('Missing PKCE code challenge for X');
          }

          return `https://x.com/i/oauth2/authorize?client_id=${
            process.env.NEXT_PUBLIC_X_CLIENT_ID
          }&response_type=code&state=${encodeURIComponent(state)}&redirect_uri=${
            process.env.NEXT_PUBLIC_X_REDIRECT_URI
          }&scope=tweet.read+tweet.write+users.read+offline.access&code_challenge_method=S256&code_challenge=${codeChallenge}`;
        });
        return;
      }

      case 'bsky': {
        // Open Bluesky auth drawer for handle/app password input
        setIsBlueskyAuthOpen(true);
        return;
      }

      default:
        assertNever(integration);
    }
  };

  const renderIntegrationList = (
    type: 'social' | 'other',
    integrations: IntegrationProvider[],
    connections: (ConnectedProvider | ConnectedIntegration)[]
  ) => (
    <Stack spacing="xs">
      <Stack spacing={6}>
        <Group>
          <Title order={2} size="h5" opacity={0.9}>
            {type === 'social' ? 'Social media accounts' : 'Other integrations'}
          </Title>

          {type === 'other' && (
            <Badge size="sm" color="gray">
              Beta
            </Badge>
          )}
        </Group>

        <Text color="dimmed" size="sm">
          {type === 'social'
            ? 'Connect your social media accounts to enable one-click posting'
            : 'Connect other tools and services'}
        </Text>
      </Stack>

      <Space h="md" />

      <MotionStack spacing={5} initial="hidden" animate="visible" variants={LIST_VARIANT.parent}>
        {integrations.map((integration, index) => {
          const specificConnections = connections.filter((p) => p.platform === integration);
          const unconfiguredFeature = getUnconfiguredIntegrationFeature(integration);

          if (specificConnections.length === 0 && unconfiguredFeature) {
            return (
              <Stack key={integration} mt={index === 0 ? 0 : 'lg'}>
                <Title order={3} size="h6" color="dimmed">
                  {titleCase(integration)}
                </Title>

                <MotionBox variants={LIST_VARIANT.child}>
                  <Item noChevron>
                    <Item.Avatar bg="dark.6">
                      <IntegrationAvatar integration={integration} />
                    </Item.Avatar>

                    <Item.Content>
                      <Item.Title>{titleCase(integration)}</Item.Title>
                      <Item.Description>
                        <FeatureNotConfigured feature={unconfiguredFeature} variant="inline" />
                      </Item.Description>
                    </Item.Content>
                  </Item>
                </MotionBox>
              </Stack>
            );
          }

          if (specificConnections.length === 0) {
            return (
              <Stack key={integration} mt={index === 0 ? 0 : 'lg'}>
                <Group spacing={4}>
                  <Title order={3} size="h6" color="dimmed">
                    {titleCase(integration)}
                  </Title>
                </Group>

                <MotionBox variants={LIST_VARIANT.child}>
                  <Item
                    actionLabel="Connect account"
                    onClick={() => handleIntegrationConnect(integration)}
                  >
                    <Item.Avatar bg="dark.6">
                      <IntegrationAvatar integration={integration} />
                    </Item.Avatar>

                    <Item.Content>
                      <Item.Title>{titleCase(integration)}</Item.Title>
                      <Item.Description>Not connected</Item.Description>
                    </Item.Content>
                  </Item>
                </MotionBox>
              </Stack>
            );
          }

          return (
            <Stack key={integration} mt={index === 0 ? 0 : 'lg'}>
              <Group spacing={4}>
                <Title order={3} size="h6" opacity={0.9} color="dimmed">
                  {titleCase(integration)}
                </Title>

                <Tooltip
                  color="dark.6"
                  label={
                    unconfiguredFeature
                      ? 'Not configured on this server'
                      : `Add more ${titleCase(integration)} accounts`
                  }
                >
                  <ActionIcon
                    disabled={unconfiguredFeature !== null}
                    ml="auto"
                    size="md"
                    color="gray"
                    variant="light"
                    onClick={() => handleIntegrationConnect(integration)}
                  >
                    <IconPlus size={16} />
                  </ActionIcon>
                </Tooltip>
              </Group>

              {specificConnections.map((connection, idx) => (
                <MotionBox
                  variants={LIST_VARIANT.child}
                  key={`${connection.platformUserId}-${idx}`}
                >
                  <Item
                    actionLabel="View details"
                    onClick={() => {
                      setIsDetailsPopupOpen({
                        isOpen: true,
                        providerDetails: connection,
                      });
                    }}
                  >
                    <Item.Avatar bg="dark.6">
                      <IntegrationAvatar integration={integration} />
                    </Item.Avatar>

                    <Item.Content>
                      <Item.Title>{connection.platformUserName}</Item.Title>
                      <Item.Description>
                        Connected{' '}
                        {formatDistanceToNow(new Date(connection.createdAt), {
                          addSuffix: true,
                        })}
                      </Item.Description>
                    </Item.Content>
                  </Item>
                </MotionBox>
              ))}
            </Stack>
          );
        })}
      </MotionStack>
    </Stack>
  );

  switch (query.status) {
    case 'idle':
    case 'loading': {
      return (
        <Stack spacing="xs">
          <Stack spacing={6}>
            <Title order={2} size="h5" opacity={0.9}>
              Social media accounts
            </Title>
            <Text color="dimmed" size="sm">
              Connect your social media accounts to enable one-click posting
            </Text>
          </Stack>

          <Space h="md" />

          {SUPPORTED_DIRECT_POSTING_SOCIAL_INTEGRATIONS.map((integration) => (
            <Item.Loading key={integration} />
          ))}
        </Stack>
      );
    }

    case 'error':
      return (
        <Stack align="center" spacing="xs">
          <ErrorUI label="Failed to load connected integrations" retry={() => query.refetch()} />
        </Stack>
      );

    case 'success': {
      const [socialProviders, otherIntegrations] = query.data.data;

      return (
        <Stack spacing="xl">
          <FadeIn key="social-providers">
            {renderIntegrationList(
              'social',
              SUPPORTED_DIRECT_POSTING_SOCIAL_INTEGRATIONS,
              socialProviders
            )}
          </FadeIn>

          <Space h="xl" />

          <FadeIn key="other-integrations">
            {renderIntegrationList('other', SUPPORTED_MESSAGING_INTEGRATIONS, otherIntegrations)}
          </FadeIn>

          <IntegrationDetails
            workspaceId={workspaceId}
            projectId={projectId}
            isOpen={isDetailsPopupOpen.isOpen}
            providerDetails={isDetailsPopupOpen.providerDetails}
            onRevoke={() => query.refetch()}
            onClose={() => setIsDetailsPopupOpen({ isOpen: false, providerDetails: null })}
          />

          <BlueskyAuthDrawer
            projectId={projectId}
            workspaceId={workspaceId}
            isOpen={isBlueskyAuthOpen}
            onSuccess={() => query.refetch()}
            onClose={() => setIsBlueskyAuthOpen(false)}
          />
        </Stack>
      );
    }

    default:
      return assertNever(query);
  }
};
