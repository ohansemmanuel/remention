import axios from 'axios';
import { titleCase } from 'title-case';
import { useRouter } from 'next/router';
import { useMutation } from 'react-query';
import { useUser } from 'next-firebase-auth';
import { IconSend } from '@tabler/icons-react';
import { showNotification } from '@mantine/notifications';
import { forwardRef, useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle } from 'tabler-icons-react';
import { Box, Button, Group, Text } from '@mantine/core';

import { Item } from '@app/ui-lib/components/Item';
import { assertNever } from '@app/utils/assertNever';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Select } from '@app/ui-lib/components/Select';
import { Mention } from '@app/domains/Mention/Mention.types/Mention';
import { useProjectConnectedProviders } from '@app/domains/Social/Social.hooks/useProjectConnectedProviders';
import {
  ConnectedProvider,
  SupportedDirectPostingSocialIntegration,
} from '@app/domains/Social/Social.types/SocialProvider';
import { Project } from '@app/domains/Project/Project.types/Project';

import { SUPPORTED_INTEGRATIONS_CONFIG } from '@app/domains/Social/constants';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { PlatformAvatar } from '@app/domains/Mention/Mention.components/PlatformAvatar';
import { FeatureNotConfigured } from '@app/domains/Features/Features.components/FeatureNotConfigured';
import { getFeatureDisabledErrorMessage } from '@app/domains/Features/Features.utils/getFeatureDisabledErrorMessage';

type Props = {
  reply: string;
  activeProject: Project;
  activeMention: Mention;
  onSuccess?: () => void;
  platform: SupportedDirectPostingSocialIntegration;
};

type SelectItemProps = {
  label: string;
  value: string;
  platform: SupportedDirectPostingSocialIntegration;
};

const SelectItem = forwardRef<HTMLDivElement, SelectItemProps>(
  ({ label, platform, ...rest }, ref) => (
    <Box
      ref={ref}
      px="xs"
      sx={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' }}
      {...rest}
    >
      <PlatformAvatar platform={platform} size="xs" />
      <Text size="sm">{label}</Text>
    </Box>
  )
);

type Status =
  | {
      value: 'unavailable';
    }
  | {
      value: 'available_but_not_connected';
    }
  | {
      value: 'available';
      connectedAccounts: ConnectedProvider[];
    };

export const OneClickReply = ({
  reply,
  activeProject,
  platform,
  activeMention,
  onSuccess,
}: Props) => {
  const user = useUser();
  const router = useRouter();
  const { getUnconfiguredIntegrationFeature } = useFeatureFlags();
  const unconfiguredIntegrationFeature = getUnconfiguredIntegrationFeature(platform);

  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>({ value: 'unavailable' });
  const [selectedPlatformUserId, setSelectedPlatformUserId] = useState<string | null>(null);

  const query = useProjectConnectedProviders(activeProject.id);

  useEffect(() => {
    const getToken = async () => {
      const idToken = await user?.getIdToken();
      setToken(idToken || null);
    };

    getToken();
  }, [user]);

  const oneClickReplyMutation = useMutation(
    async () => {
      if (!token || status.value !== 'available') return;

      await axios.post(
        `/api/social/${activeMention.platform}/post`,
        {
          content: reply,
          projectId: activeProject.id,
          replyToUrl: activeMention.url,
          platform: activeMention.platform,
          workspaceId: activeProject.workspaceId,
          platformUserId: selectedPlatformUserId,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
    },
    {
      onSuccess: () => {
        showNotification({
          color: 'green',
          title: 'Done',
          message: 'Reply posted',
        });

        onSuccess?.();
      },
      onError: (error) => {
        const errorMessage =
          getFeatureDisabledErrorMessage(error) ??
          (error instanceof Error ? error.message : 'Failed to post reply. Please try again.');

        showNotification({
          color: 'red',
          title: 'Oops. Something went wrong.',
          message: errorMessage,
        });
      },
    }
  );

  useEffect(() => {
    switch (query.status) {
      case 'success': {
        const repylableFn = SUPPORTED_INTEGRATIONS_CONFIG[platform]?.linkVerifier;

        if (!repylableFn) {
          setStatus({ value: 'unavailable' });
          break;
        }

        const platformConnectedProviders = query.data.data[0].filter(
          (provider) => provider.platform === platform
        );

        if (platformConnectedProviders.length === 0) {
          setStatus({
            value: 'available_but_not_connected',
          });

          break;
        }

        const isReplyable = repylableFn(activeMention.url);

        if (!isReplyable) {
          setStatus({ value: 'unavailable' });
          break;
        }

        setStatus({
          value: 'available',
          connectedAccounts: platformConnectedProviders,
        });

        setSelectedPlatformUserId(platformConnectedProviders[0].platformUserId);

        break;
      }

      default:
        break;
    }
  }, [query.status]);

  switch (query.status) {
    case 'idle':
    case 'loading':
      return (
        <FadeIn key={query.status}>
          <Item.Loading />
        </FadeIn>
      );

    case 'error':
      return (
        <FadeIn key={query.status}>
          <Item
            onClick={() => {
              query.refetch();
            }}
            actionLabel="Retry"
          >
            <Item.Avatar color="red">
              <AlertCircle />
            </Item.Avatar>
            <Item.Content>
              <Item.Title>Could not fetch accounts</Item.Title>
              <Item.Description>
                An error occured while fetching your connected {titleCase(platform)} accounts
              </Item.Description>
            </Item.Content>
          </Item>
        </FadeIn>
      );

    case 'success': {
      switch (status.value) {
        case 'unavailable':
          return null;

        case 'available_but_not_connected':
          if (unconfiguredIntegrationFeature) {
            return (
              <FadeIn key="not_configured">
                <FeatureNotConfigured feature={unconfiguredIntegrationFeature} />
              </FadeIn>
            );
          }

          return (
            <FadeIn key={status.value}>
              <Item
                actionLabel="Connect"
                onClick={() => {
                  const pathSegments = router.asPath.split('/');

                  // Replace the last segment with 'settings'
                  pathSegments[pathSegments.length - 1] = 'settings#integrations';

                  const newPath = pathSegments.join('/');

                  router.push(newPath);
                }}
              >
                <Item.Avatar color="yellow">
                  <AlertTriangle />
                </Item.Avatar>
                <Item.Content>
                  <Item.Title>Connect {titleCase(platform)} account</Item.Title>
                  <Item.Description>
                    Enable one-click reply from your {titleCase(platform)} account
                  </Item.Description>
                </Item.Content>
              </Item>
            </FadeIn>
          );

        case 'available':
          return (
            <FadeIn key={status.value}>
              <Group align="end">
                <FadeIn key={selectedPlatformUserId}>
                  <Select
                    size="sm"
                    inputStyles={{
                      border: 0,
                    }}
                    maw={200}
                    withinPortal
                    label="Select account"
                    dropdownPosition="bottom"
                    data={status.connectedAccounts.map((account) => ({
                      value: account.platformUserId,
                      label: account.platformUserName,
                      platform,
                    }))}
                    maxDropdownHeight={400}
                    itemComponent={SelectItem}
                    value={selectedPlatformUserId}
                    onChange={(value) => {
                      setSelectedPlatformUserId(value);
                    }}
                    placeholder={`Select ${titleCase(platform)} account`}
                    icon={<PlatformAvatar platform={platform} size="xs" />}
                  />
                </FadeIn>

                <Button
                  ml="auto"
                  size="sm"
                  radius="xl"
                  variant="outline"
                  leftIcon={<IconSend size={16} />}
                  loading={oneClickReplyMutation.isLoading}
                  onClick={() => oneClickReplyMutation.mutate()}
                  sx={{
                    border: 'none',
                  }}
                >
                  {oneClickReplyMutation.isLoading ? 'Posting...' : 'Post reply'}
                </Button>
              </Group>
            </FadeIn>
          );

        default:
          return assertNever(status);
      }
    }

    default:
      return assertNever(query);
  }
};
