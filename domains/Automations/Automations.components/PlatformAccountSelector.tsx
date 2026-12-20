import { titleCase } from 'title-case';
import React, { useState } from 'react';
import { IconAlertCircle } from '@tabler/icons-react';
import { Text, Group, Radio, Stack, Center, SegmentedControl, Box } from '@mantine/core';

import { FadeIn } from '@app/ui-lib/components/FadeIn';
import {
  SupportedDirectPostingSocialIntegration,
  ConnectedProvider,
} from '@app/domains/Social/Social.types/SocialProvider';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { SUPPORTED_DIRECT_POSTING_SOCIAL_INTEGRATIONS } from '@app/domains/Social/constants';
import { IntegrationAvatar } from '@app/domains/Integration/Integration.components/IntegrationAvatar';
import { FeatureNotConfigured } from '@app/domains/Features/Features.components/FeatureNotConfigured';

type Props = {
  connectedAccountId?: string;
  initialPlatform?: SupportedDirectPostingSocialIntegration;
  connectedAccounts: ConnectedProvider[];
  onAccountChange: (accountId: string, platform: SupportedDirectPostingSocialIntegration) => void;
};

export const PlatformAccountSelector = ({
  initialPlatform,
  connectedAccountId,
  connectedAccounts,
  onAccountChange,
}: Props) => {
  const { getUnconfiguredIntegrationFeature } = useFeatureFlags();
  const [activePlatform, setActivePlatform] = useState<SupportedDirectPostingSocialIntegration>(
    initialPlatform || 'reddit'
  );

  const handlePlatformChange = (newPlatform: SupportedDirectPostingSocialIntegration) => {
    setActivePlatform(newPlatform);
  };

  const handleAccountSelect = (accountId: string) => {
    onAccountChange(accountId, activePlatform);
  };

  return (
    <>
      <SegmentedControl
        w="100%"
        size="xs"
        value={activePlatform}
        onChange={(value) => {
          handlePlatformChange(value as SupportedDirectPostingSocialIntegration);
        }}
        data={SUPPORTED_DIRECT_POSTING_SOCIAL_INTEGRATIONS.map((integration) => ({
          value: integration,
          label: (
            <Center>
              <Group spacing={4}>
                <IntegrationAvatar size="xs" integration={integration} />
                <Text size="xs" color="dimmed">
                  {titleCase(integration)}
                </Text>
              </Group>
            </Center>
          ),
        }))}
      />

      <FadeIn key={activePlatform} py="sm">
        {(() => {
          const accounts = connectedAccounts.filter((p) => p.platform === activePlatform);
          const unconfiguredFeature = getUnconfiguredIntegrationFeature(activePlatform);

          if (accounts.length === 0 && unconfiguredFeature) {
            return (
              <Stack spacing={4} px="xs">
                <Text size="sm">{titleCase(activePlatform)} posting is unavailable</Text>
                <FeatureNotConfigured feature={unconfiguredFeature} variant="inline" />
              </Stack>
            );
          }

          if (accounts.length === 0 || connectedAccounts.length === 0) {
            return (
              <Group spacing="xs" noWrap align="start" px="xs">
                <IconAlertCircle size={30} color="gray" />

                <Stack spacing={2}>
                  <Text size="sm">No connected {titleCase(activePlatform)} accounts</Text>
                  <Text size="xs" color="dimmed">
                    Go to{' '}
                    <Text span color="pink.7">
                      Settings → Integrations
                    </Text>{' '}
                    to connect one
                  </Text>
                </Stack>
              </Group>
            );
          }

          return (
            <Box px="xs">
              <Text size="xs" fw={500} color="dimmed" mb="xs">
                Connected Accounts
              </Text>
              <Radio.Group value={connectedAccountId || ''} onChange={handleAccountSelect}>
                <Stack spacing="xs">
                  {accounts.map((account) => (
                    <Radio
                      key={account.platformUserId}
                      value={account.platformUserId}
                      label={`${account.platformUserName.slice(0, 25)}${
                        account.platformUserName.length > 25 ? '...' : ''
                      }`}
                    />
                  ))}
                </Stack>
              </Radio.Group>
            </Box>
          );
        })()}
      </FadeIn>
    </>
  );
};
