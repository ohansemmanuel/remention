import {
  Box,
  rem,
  Text,
  Menu,
  Stack,
  Group,
  Switch,
  Button,
  Divider,
  Tooltip,
  Collapse,
  ActionIcon,
  NumberInput,
  useMantineTheme,
} from '@mantine/core';
import React from 'react';
import { titleCase } from 'title-case';
import { useDisclosure } from '@mantine/hooks';
import { IconWindow, IconBrain, IconInfoCircle, IconNumbers } from '@tabler/icons-react';

import {
  ConnectedProvider,
  SupportedDirectPostingSocialIntegration,
} from '@app/domains/Social/Social.types/SocialProvider';
import { MAX_DAILY_AUTOMATION_POST_LIMIT } from '@app/constants/limits';
import { getNodeDropdownSharedStyles } from '@app/domains/Automations/Automation.utils/getNodeDropdownSharedStyles';

import { NodeToolbarContainer } from '../../NodeToolbarContainer';
import { PlatformAccountSelector } from '../../PlatformAccountSelector';

import { PostReplyData } from './types';
import { DeleteNode } from '../../DeleteNode';

type Props = {
  id: string;
  show: boolean;
  selected: boolean;
  data: PostReplyData;
  connectedAccounts: ConnectedProvider[];
  updateNodeData: (nodeId: string, newData: PostReplyData) => void;
  deleteNode: (nodeId: string) => void;
};

export const PostReplyNodeMenu = ({
  id,
  data,
  show,
  selected,
  deleteNode,
  updateNodeData,
  connectedAccounts,
}: Props) => {
  const theme = useMantineTheme();

  const [memoryMenuOpened, memoryMenuHandlers] = useDisclosure(false);
  const [accountMenuOpened, accountMenuHandlers] = useDisclosure(false);
  const [replyWindowMenuOpened, replyWindowMenuHandlers] = useDisclosure(false);
  const [dailyPostLimitMenuOpened, dailyPostLimitMenuHandlers] = useDisclosure(false);

  const handleAccountChange = (
    connectedAccountId: string,
    platform: SupportedDirectPostingSocialIntegration
  ) => {
    updateNodeData(id, {
      ...data,
      platform,
      connectedAccountId,
    });
    accountMenuHandlers.close();
  };

  const handleMemoryToggle = (enabled: boolean) => {
    updateNodeData(id, {
      ...data,
      memoryEnabled: enabled,
      memoryRetentionDays: enabled ? data.memoryRetentionDays || 7 : undefined,
    });
  };

  const handleMemoryRetentionChange = (value: number | string) => {
    const numValue = typeof value === 'string' ? parseInt(value, 10) : value;
    const clampedValue = Math.max(1, Math.min(30, numValue || 7));

    updateNodeData(id, {
      ...data,
      memoryRetentionDays: clampedValue,
    });
  };

  const dailyPostLimit = data.dailyPostLimit ?? MAX_DAILY_AUTOMATION_POST_LIMIT;

  return (
    <NodeToolbarContainer show={show} selected={selected}>
      <Menu
        shadow="md"
        width={300}
        position="bottom-start"
        opened={accountMenuOpened}
        onChange={accountMenuHandlers.toggle}
      >
        <Tooltip
          label="Account"
          position="top"
          color="dark.7"
          styles={{
            tooltip: {
              fontSize: 10,
            },
          }}
        >
          <Menu.Target>
            <Button
              variant="subtle"
              size="xs"
              compact
              color="gray"
              onMouseEnter={() => {
                if (memoryMenuOpened) {
                  memoryMenuHandlers.close();
                }

                if (replyWindowMenuOpened) {
                  replyWindowMenuHandlers.close();
                }
              }}
            >
              {data.connectedAccountId
                ? connectedAccounts.find((p) => p.platformUserId === data.connectedAccountId)
                    ?.platformUserName ?? 'Select Account'
                : 'Select Account'}
            </Button>
          </Menu.Target>
        </Tooltip>

        <Menu.Dropdown
          sx={getNodeDropdownSharedStyles}
          onMouseLeave={() => {
            if (accountMenuHandlers) {
              accountMenuHandlers.close();
            }
          }}
        >
          <PlatformAccountSelector
            connectedAccounts={connectedAccounts}
            onAccountChange={handleAccountChange}
            initialPlatform={data.platform || undefined}
            connectedAccountId={data.connectedAccountId || undefined}
          />
        </Menu.Dropdown>
      </Menu>

      <Menu
        shadow="md"
        position="bottom-start"
        opened={replyWindowMenuOpened}
        onChange={replyWindowMenuHandlers.toggle}
      >
        <Tooltip
          color="dark.7"
          position="top"
          label="Reply Window"
          styles={{
            tooltip: { fontSize: 10 },
          }}
        >
          <Menu.Target>
            <ActionIcon
              radius="xl"
              onMouseEnter={() => {
                if (memoryMenuOpened) {
                  memoryMenuHandlers.close();
                }

                if (accountMenuOpened) {
                  accountMenuHandlers.close();
                }

                if (dailyPostLimitMenuOpened) {
                  dailyPostLimitMenuHandlers.close();
                }
              }}
            >
              <IconWindow size={rem(16)} />
            </ActionIcon>
          </Menu.Target>
        </Tooltip>

        <Menu.Dropdown
          sx={getNodeDropdownSharedStyles}
          onMouseLeave={() => {
            if (replyWindowMenuHandlers) {
              replyWindowMenuHandlers.close();
            }
          }}
        >
          <Menu.Label>Days</Menu.Label>

          <Stack spacing="xs" mb="xs" pos="relative" px="xs">
            <NumberInput
              min={0}
              step={1}
              max={100}
              value={data.replyWindow}
              onChange={(val) => {
                const days = typeof val === 'number' ? val : 30;
                updateNodeData(id, { ...data, replyWindow: days });
              }}
              styles={(t) => ({
                input: {
                  border: 0,
                  backgroundColor: t.colors.dark[8],
                },
                control: {
                  border: 0,
                },
              })}
            />

            <Box maw={200}>
              <Text size="xs" color="dimmed">
                {data.replyWindow > 0
                  ? `Wait ${
                      data.replyWindow
                    } days before replying to the same post again on this ${titleCase(
                      data.platform ?? 'social'
                    )} account`
                  : 'Reply as many times as you want to the same post on this account'}
              </Text>
            </Box>
          </Stack>
        </Menu.Dropdown>
      </Menu>

      <Menu
        shadow="md"
        position="bottom-start"
        opened={dailyPostLimitMenuOpened}
        onChange={dailyPostLimitMenuHandlers.toggle}
      >
        <Tooltip
          color="dark.7"
          position="top"
          label="Daily post limit"
          styles={{
            tooltip: { fontSize: 10 },
          }}
        >
          <Menu.Target>
            <ActionIcon
              radius="xl"
              onMouseEnter={() => {
                if (replyWindowMenuOpened) {
                  replyWindowMenuHandlers.close();
                }

                if (memoryMenuOpened) {
                  memoryMenuHandlers.close();
                }

                if (accountMenuOpened) {
                  accountMenuHandlers.close();
                }
              }}
            >
              <IconNumbers size={rem(16)} />
            </ActionIcon>
          </Menu.Target>
        </Tooltip>

        <Menu.Dropdown
          sx={getNodeDropdownSharedStyles}
          onMouseLeave={() => {
            if (dailyPostLimitMenuHandlers) {
              dailyPostLimitMenuHandlers.close();
            }
          }}
        >
          <Menu.Label>Set daily post limit</Menu.Label>

          <Stack spacing="xs" mb="xs" pos="relative" px="xs">
            <NumberInput
              min={1}
              step={1}
              max={MAX_DAILY_AUTOMATION_POST_LIMIT}
              value={dailyPostLimit}
              onChange={(val) => {
                const count = typeof val === 'number' ? val : MAX_DAILY_AUTOMATION_POST_LIMIT;

                updateNodeData(id, { ...data, dailyPostLimit: count });
              }}
              styles={(t) => ({
                input: {
                  border: 0,
                  backgroundColor: t.colors.dark[8],
                },
                control: {
                  border: 0,
                },
              })}
            />
          </Stack>

          <Stack spacing="xs" mb="xs" pos="relative" px="xs">
            <Box maw={200}>
              <Text size="xs" color="dimmed">
                {`Maximum of ${dailyPostLimit} daily repl${
                  dailyPostLimit > 1 ? 'ies' : 'y'
                } for this
                automation`}
              </Text>
            </Box>
          </Stack>
        </Menu.Dropdown>
      </Menu>

      <Menu
        shadow="md"
        width={350}
        position="bottom-start"
        opened={memoryMenuOpened}
        onChange={memoryMenuHandlers.toggle}
      >
        <Tooltip
          label="Memory"
          position="top"
          color="dark.7"
          styles={{
            tooltip: { fontSize: 10 },
          }}
        >
          <Menu.Target>
            <ActionIcon
              radius="xl"
              variant="subtle"
              color="gray"
              onMouseEnter={() => {
                if (replyWindowMenuOpened) {
                  replyWindowMenuHandlers.close();
                }

                if (accountMenuOpened) {
                  accountMenuHandlers.close();
                }

                if (dailyPostLimitMenuOpened) {
                  dailyPostLimitMenuHandlers.close();
                }
              }}
            >
              <IconBrain
                size={rem(16)}
                color={data.memoryEnabled ? theme.colors.pink[6] : 'white'}
              />
            </ActionIcon>
          </Menu.Target>
        </Tooltip>

        <Menu.Dropdown
          maw={220}
          sx={getNodeDropdownSharedStyles}
          onMouseLeave={() => {
            if (memoryMenuHandlers) {
              memoryMenuHandlers.close();
            }
          }}
        >
          <Stack spacing="md" px="xs" pb="xs">
            <Stack spacing={4}>
              <Text size="sm">Memory</Text>

              <Text size="xs" color="dimmed">
                Save posts so AI agents can reference them later
              </Text>
            </Stack>

            <Stack spacing="xs">
              <Text size="sm" opacity={0.7}>
                Activate
              </Text>

              <Switch
                size="sm"
                checked={data.memoryEnabled || false}
                onChange={(event) => handleMemoryToggle(event.currentTarget.checked)}
              />
            </Stack>

            <Collapse in={data.memoryEnabled ?? false}>
              <Stack spacing="xs">
                <Group spacing={4}>
                  <Text size="sm" opacity={0.7}>
                    Retention
                  </Text>

                  <Tooltip
                    color="dark.7"
                    position="right"
                    label="How long to store posts (1-30 days)"
                  >
                    <ActionIcon size="xs" radius="xl" variant="transparent" color="gray">
                      <IconInfoCircle size={20} color={theme.colors.gray[6]} />
                    </ActionIcon>
                  </Tooltip>
                </Group>

                <NumberInput
                  min={1}
                  max={30}
                  className="nowheel nodrag"
                  value={data.memoryRetentionDays || 7}
                  onChange={handleMemoryRetentionChange}
                  styles={(t) => ({
                    input: {
                      border: 0,
                      backgroundColor: t.colors.dark[8],
                    },
                    control: {
                      border: 0,
                    },
                  })}
                />
              </Stack>
            </Collapse>
          </Stack>
        </Menu.Dropdown>
      </Menu>

      <Divider variant="solid" orientation="vertical" size="xs" />

      <DeleteNode handleDelete={() => deleteNode(id)} />
    </NodeToolbarContainer>
  );
};
