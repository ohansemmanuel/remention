import {
  Box,
  Text,
  Menu,
  Flex,
  Radio,
  Group,
  Button,
  Stack,
  Center,
  Tooltip,
  Divider,
  SegmentedControl,
} from '@mantine/core';
import { titleCase } from 'title-case';
import React, { useState } from 'react';
import { useDisclosure } from '@mantine/hooks';
import { IconAlertCircle } from '@tabler/icons-react';

import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { FeatureNotConfigured } from '@app/domains/Features/Features.components/FeatureNotConfigured';
import { ConnectedIntegration } from '@app/domains/Integration/Integration.types/ConnectedIntegration';
import { getNodeDropdownSharedStyles } from '@app/domains/Automations/Automation.utils/getNodeDropdownSharedStyles';
import { IntegrationAvatar } from '@app/domains/Integration/Integration.components/IntegrationAvatar';

import { DeleteNode } from '../../DeleteNode';
import { NodeToolbarContainer } from '../../NodeToolbarContainer';

import { GetNotifiedData, SupportedMessagingPlatform } from './types';

const SUPPORTED_MESSAGING_PLATFORMS: SupportedMessagingPlatform[] = ['slack', 'discord'];

type Props = {
  id: string;
  show: boolean;
  selected: boolean;
  data: GetNotifiedData;
  connectedAccounts: ConnectedIntegration[];
  updateNodeData: (nodeId: string, newData: GetNotifiedData) => void;
  deleteNode: (nodeId: string) => void;
};

export const GetNotifiedNodeMenu = ({
  id,
  data,
  show,
  selected,
  deleteNode,
  updateNodeData,
  connectedAccounts,
}: Props) => {
  const [menuOpened, menuHandlers] = useDisclosure(false);
  const { getUnconfiguredIntegrationFeature } = useFeatureFlags();
  const [activePlatform, setActivePlatform] = useState<SupportedMessagingPlatform>('slack');

  const handleAccountSelect = (
    connectedAccountId: string,
    platform: SupportedMessagingPlatform
  ) => {
    updateNodeData(id, {
      ...data,
      platform,
      connectedAccountId,
    });
    menuHandlers.close();
  };

  return (
    <NodeToolbarContainer show={show} selected={selected}>
      <Menu
        shadow="md"
        position="bottom-start"
        opened={menuOpened}
        onChange={menuHandlers.toggle}
        width={300}
      >
        <Tooltip
          label="Channel"
          position="top"
          color="dark.7"
          styles={{
            tooltip: {
              fontSize: 10,
            },
          }}
        >
          <Menu.Target>
            <Button variant="subtle" size="xs" compact color="gray">
              {data.connectedAccountId
                ? connectedAccounts.find((p) => p.platformUserId === data.connectedAccountId)
                    ?.platformUserName ?? 'Select Channel'
                : 'Select Channel'}
            </Button>
          </Menu.Target>
        </Tooltip>

        <Menu.Dropdown sx={getNodeDropdownSharedStyles} onMouseLeave={menuHandlers.close}>
          <SegmentedControl
            w="100%"
            value={activePlatform}
            onChange={(value) => setActivePlatform(value as SupportedMessagingPlatform)}
            data={SUPPORTED_MESSAGING_PLATFORMS.map((platform) => ({
              value: platform,
              label: (
                <Center>
                  <Group spacing={4}>
                    <IntegrationAvatar size="xs" integration={platform} />
                    <Text size="xs" color="dimmed">
                      {titleCase(platform)}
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
                    <Text size="sm">{titleCase(activePlatform)} notifications are unavailable</Text>
                    <FeatureNotConfigured feature={unconfiguredFeature} variant="inline" />
                  </Stack>
                );
              }

              if (accounts.length === 0) {
                return (
                  <Group spacing="xs" noWrap align="start" px="xs">
                    <IconAlertCircle size={30} color="gray" />

                    <Stack spacing={2}>
                      <Text size="sm">No connected {titleCase(activePlatform)} channels</Text>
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
                <>
                  <Menu.Label>Connected Channels</Menu.Label>
                  <Radio.Group
                    value={data.connectedAccountId || ''}
                    onChange={(value: string) => handleAccountSelect(value, activePlatform)}
                  >
                    {accounts.map((account) => (
                      <Menu.Item key={account.platformUserId}>
                        <Radio value={account.platformUserId} label={account.platformUserName} />
                      </Menu.Item>
                    ))}
                  </Radio.Group>
                </>
              );
            })()}
          </FadeIn>
        </Menu.Dropdown>
      </Menu>

      <Divider variant="solid" orientation="vertical" size="xs" />

      <DeleteNode handleDelete={() => deleteNode(id)} />
    </NodeToolbarContainer>
  );
};
