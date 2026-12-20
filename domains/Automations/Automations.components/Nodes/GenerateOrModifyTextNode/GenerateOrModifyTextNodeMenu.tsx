import {
  Menu,
  Box,
  Text,
  Group,
  Button,
  Stack,
  Switch,
  Tooltip,
  Divider,
  Checkbox,
  ScrollArea,
  SegmentedControl,
  useMantineTheme,
} from '@mantine/core';
import { titleCase } from 'title-case';
import { useNodes } from '@xyflow/react';
import { useDisclosure } from '@mantine/hooks';
import React, { useEffect, useMemo } from 'react';
import {
  IconPlus,
  IconWorld,
  IconInfoCircle,
  IconBook,
  IconBrain,
  IconCheck,
} from '@tabler/icons-react';

import { ChatModel } from '@app/domains/Chat/Chat.types/ChatModel';

import {
  ConnectedProvider,
  SupportedDirectPostingSocialIntegration,
} from '@app/domains/Social/Social.types/SocialProvider';
import { Source } from '@app/domains/Sources/Sources.types/Source';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { TONE_PRESETS } from '@app/domains/CustomTone/CustomTone.constants';
import { TonePreset } from '@app/domains/CustomTone/CustomTone.types/TonePreset';
import { CustomTone } from '@app/domains/CustomTone/CustomTone.types/CustomTone';
import { MotionUnstyledButton } from '@app/ui-lib/components/MotionUnstyledButton';
import { CustomToneId } from '@app/domains/CustomTone/CustomTone.types/CustomToneId';
import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';
import { getAllPostReplyNodes } from '@app/domains/Automations/Automation.utils/getPostReplyNode';

import { NodeToolbarContainer } from '../../NodeToolbarContainer';
import { PlatformAccountSelector } from '../../PlatformAccountSelector';
import { getNodeDropdownSharedStyles } from '../../../Automation.utils/getNodeDropdownSharedStyles';

import { GenerateOrModifyTextData } from './types';
import { DeleteNode } from '../../DeleteNode';

const MODEL_OPTIONS: { model: ChatModel; label: string; description: string }[] = [
  { model: 'min', label: 'Min', description: 'Fastest model for quick replies' },
  { model: 'medium', label: 'Medium', description: 'Balanced model for most use cases' },
  { model: 'max', label: 'Max', description: 'State of the art thinking model' },
];

type Props = {
  id: string;
  show: boolean;
  selected: boolean;
  sources: Source[];
  customTones: CustomTone[];
  data: GenerateOrModifyTextData;
  connectedAccounts: ConnectedProvider[];
  updateNodeData: (nodeId: string, newData: GenerateOrModifyTextData) => void;
  deleteNode: (nodeId: string) => void;
};

export const GenerateOrModifyTextNodeMenu = ({
  id,
  data,
  show,
  sources,
  selected,
  customTones,
  updateNodeData,
  deleteNode,
  connectedAccounts,
}: Props) => {
  const nodes = useNodes<AutomationCanvasNode>();
  const theme = useMantineTheme();

  const [toneMenuOpened, toneMenuHandlers] = useDisclosure(false);
  const [toolsMenuOpened, toolsMenuHandlers] = useDisclosure(false);
  const [modelMenuOpened, modelMenuHandlers] = useDisclosure(false);
  const [memoryMenuOpened, memoryMenuHandlers] = useDisclosure(false);
  const [sourcesMenuOpened, sourcesMenuHandlers] = useDisclosure(false);
  const [temperatureMenuOpened, temperatureMenuHandlers] = useDisclosure(false);

  const handleModelChange = (model: ChatModel) => {
    updateNodeData(id, { ...data, model });
  };

  const handleTemperatureChange = (newTemperature: number) => {
    updateNodeData(id, { ...data, temperature: newTemperature });
  };

  const handleToneChange = (newTone: TonePreset | CustomToneId) => {
    updateNodeData(id, { ...data, selectedTone: newTone });
  };

  const handleWebSearchChange = (enabled: boolean) => {
    updateNodeData(id, { ...data, webSearchEnabled: enabled });
  };

  const handleSourceToggle = (sourceId: SourceId, checked: boolean) => {
    const currentSourceIds = data.selectedSourceIds || [];
    const newSourceIds = checked
      ? [...currentSourceIds, sourceId]
      : currentSourceIds.filter((currentId) => currentId !== sourceId);

    updateNodeData(id, { ...data, selectedSourceIds: newSourceIds });
  };

  const handleMemoryToggle = (enabled: boolean) => {
    if (enabled) {
      const postReplyNodes = getAllPostReplyNodes(nodes);

      let defaultPlatform: SupportedDirectPostingSocialIntegration | undefined;
      let defaultAccountId: string | undefined;

      let shouldOpenMemoryConfigDialog = false;

      /**
       * Sensible default if there's exactly one PostReply node
       * with its platform and account already set
       */
      if (postReplyNodes.length === 1) {
        const postReplyNode = postReplyNodes[0];

        if (postReplyNode.data.platform && postReplyNode.data.connectedAccountId) {
          defaultPlatform = postReplyNode.data.platform;
          defaultAccountId = postReplyNode.data.connectedAccountId;
        } else {
          shouldOpenMemoryConfigDialog = true;
        }
      } else {
        shouldOpenMemoryConfigDialog = true;
      }

      if (defaultPlatform && defaultAccountId) {
        updateNodeData(id, {
          ...data,
          memory: {
            platform: defaultPlatform,
            connectedAccountId: defaultAccountId,
          },
        });
      } else if (data.memory?.platform && data.memory?.connectedAccountId) {
        // Keep existing memory if it's valid
        updateNodeData(id, {
          ...data,
          memory: data.memory,
        });
      } else {
        // No valid defaults available, will need user configuration
        shouldOpenMemoryConfigDialog = true;
      }

      // Open the memory configuration dialog if needed
      if (shouldOpenMemoryConfigDialog) {
        memoryMenuHandlers.open();
      }
    } else {
      updateNodeData(id, {
        ...data,
        memory: undefined,
      });
    }
  };

  const handleMemoryAccountChange = (
    accountId: string,
    platform: SupportedDirectPostingSocialIntegration
  ) => {
    updateNodeData(id, {
      ...data,
      memory: {
        platform,
        connectedAccountId: accountId,
      },
    });
  };

  const selectedTonePreset = TONE_PRESETS.find((t) => t.tone === data.selectedTone);
  const selectedCustomTone = customTones.find((t) => t.id === data.selectedTone);

  const selectedToneDisplay = selectedTonePreset
    ? `${selectedTonePreset.icon} ${data.selectedTone}`
    : selectedCustomTone
    ? selectedCustomTone.name
    : '🔤 Unknown';

  const availableSourceIds = useMemo(() => sources.map((source) => source.id), [sources]);

  const validSelectedSourceIds = useMemo(() => {
    const currentSelectedIds = data.selectedSourceIds || [];

    return currentSelectedIds.filter((sourceId) => availableSourceIds.includes(sourceId));
  }, [data.selectedSourceIds, availableSourceIds]);

  useEffect(() => {
    const currentSelectedIds = data.selectedSourceIds || [];

    const hasStaleIds =
      currentSelectedIds.length !== validSelectedSourceIds.length ||
      currentSelectedIds.some((currentId) => !validSelectedSourceIds.includes(currentId));

    if (hasStaleIds) {
      updateNodeData(id, { ...data, selectedSourceIds: validSelectedSourceIds });
    }
  }, [id, data, validSelectedSourceIds, updateNodeData]);

  const isToolActive = !!data.webSearchEnabled || !!data.memory;
  const selectedSourcesCount = validSelectedSourceIds.length;

  const currentModel = data.model ?? 'medium';
  const currentModelOption = MODEL_OPTIONS.find((o) => o.model === currentModel)!;

  return (
    <NodeToolbarContainer show={show} selected={selected}>
      <Menu
        shadow="md"
        position="bottom-start"
        opened={modelMenuOpened}
        onChange={modelMenuHandlers.toggle}
      >
        <Tooltip
          label="Model"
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
                if (temperatureMenuOpened) {
                  temperatureMenuHandlers.close();
                }
                if (toneMenuOpened) {
                  toneMenuHandlers.close();
                }
                if (toolsMenuOpened) {
                  toolsMenuHandlers.close();
                }
                if (sourcesMenuOpened) {
                  sourcesMenuHandlers.close();
                }
                if (memoryMenuOpened) {
                  memoryMenuHandlers.close();
                }
              }}
            >
              <Group spacing={4}>
                <IconBrain size={14} />
                <Text size="xs" fw={500}>
                  {currentModelOption.label}
                </Text>
              </Group>
            </Button>
          </Menu.Target>
        </Tooltip>

        <Menu.Dropdown
          sx={getNodeDropdownSharedStyles}
          px="xs"
          onMouseLeave={() => {
            if (modelMenuHandlers) {
              modelMenuHandlers.close();
            }
          }}
        >
          <Text size="xs" fw={500} mb="xs">
            Model
          </Text>

          {MODEL_OPTIONS.map((option) => (
            <Menu.Item
              key={option.model}
              onClick={() => {
                handleModelChange(option.model);
                modelMenuHandlers.close();
              }}
              icon={<IconBrain size={14} />}
              {...(currentModel === option.model && {
                rightSection: <IconCheck size={14} stroke={3} />,
              })}
              sx={(t) => ({
                backgroundColor: currentModel === option.model ? t.colors.dark[7] : undefined,
              })}
            >
              <Text size="xs" fw={500}>
                {option.label}
              </Text>
              <Text size={11} color="dimmed">
                {option.description}
              </Text>
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>

      <Menu
        shadow="md"
        position="bottom-start"
        opened={temperatureMenuOpened}
        onChange={temperatureMenuHandlers.toggle}
      >
        <Tooltip
          label="Temperature"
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
                if (modelMenuOpened) {
                  modelMenuHandlers.close();
                }
                if (toneMenuOpened) {
                  toneMenuHandlers.close();
                }
                if (toolsMenuOpened) {
                  toolsMenuHandlers.close();
                }
              }}
            >
              {data.temperature.toFixed(1)}
            </Button>
          </Menu.Target>
        </Tooltip>

        <Menu.Dropdown
          sx={getNodeDropdownSharedStyles}
          px="xs"
          onMouseLeave={() => {
            if (temperatureMenuHandlers) {
              temperatureMenuHandlers.close();
            }
          }}
        >
          <Text size="xs" fw={500} mb="xs">
            Temperature
          </Text>

          <SegmentedControl
            size="xs"
            fullWidth
            value={data.temperature.toString()}
            onChange={(value) => {
              handleTemperatureChange(parseFloat(value));
              temperatureMenuHandlers.close();
            }}
            data={[
              { value: '0', label: '0' },
              { value: '0.1', label: '0.1' },
              { value: '0.2', label: '0.2' },
              { value: '0.3', label: '0.3' },
              { value: '0.4', label: '0.4' },
              { value: '0.5', label: '0.5' },
              { value: '0.6', label: '0.6' },
              { value: '0.7', label: '0.7' },
              { value: '0.8', label: '0.8' },
              { value: '0.9', label: '0.9' },
              { value: '1', label: '1.0' },
            ]}
          />

          <Group position="apart" mt="xs">
            <Text size="xs" color="dimmed">
              Reserved
            </Text>
            <Text size="xs" color="dimmed">
              Creative
            </Text>
          </Group>
        </Menu.Dropdown>
      </Menu>

      <Menu
        shadow="md"
        position="bottom-start"
        opened={toneMenuOpened}
        onChange={toneMenuHandlers.toggle}
      >
        <Tooltip
          label="Tone"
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
              compact
              size="xs"
              color="gray"
              variant="subtle"
              onMouseEnter={() => {
                if (modelMenuOpened) {
                  modelMenuHandlers.close();
                }
                if (temperatureMenuOpened) {
                  temperatureMenuHandlers.close();
                }
              }}
            >
              <Text size="xs" fw={500}>
                {selectedToneDisplay}
              </Text>
            </Button>
          </Menu.Target>
        </Tooltip>

        <Menu.Dropdown
          sx={getNodeDropdownSharedStyles}
          px="xs"
          onMouseLeave={() => {
            if (toneMenuHandlers) {
              toneMenuHandlers.close();
            }
          }}
        >
          <Text size="xs" fw={500} mb="xs">
            Tone
          </Text>

          <Text size="xs" fw={500} color="dimmed" mt="xs" mb="xs">
            Presets
          </Text>
          {TONE_PRESETS.map((t) => (
            <Menu.Item
              icon={t.icon}
              key={t.tone}
              onClick={() => {
                handleToneChange(t.tone);
                toneMenuHandlers.close();
              }}
            >
              {t.label}
            </Menu.Item>
          ))}

          {/* Custom Tones */}
          {customTones.length > 0 && (
            <>
              <Text size="xs" fw={500} color="dimmed" mt="xs" mb="xs">
                Custom
              </Text>
              {customTones.map((t) => (
                <Menu.Item
                  key={t.id}
                  onClick={() => {
                    handleToneChange(t.id);
                    toneMenuHandlers.close();
                  }}
                >
                  {t.name}
                </Menu.Item>
              ))}
            </>
          )}
        </Menu.Dropdown>
      </Menu>

      <Menu
        shadow="md"
        position="bottom-start"
        opened={toolsMenuOpened}
        onChange={toolsMenuHandlers.toggle}
      >
        <Tooltip
          label="Tools"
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
              size="xs"
              compact
              color="gray"
              variant="subtle"
              onMouseEnter={() => {
                if (modelMenuOpened) {
                  modelMenuHandlers.close();
                }
                if (toneMenuOpened) {
                  toneMenuHandlers.close();
                }
                if (temperatureMenuOpened) {
                  temperatureMenuHandlers.close();
                }
                if (sourcesMenuOpened) {
                  sourcesMenuHandlers.close();
                }
                if (memoryMenuOpened) {
                  memoryMenuHandlers.close();
                }
              }}
            >
              <IconPlus
                size={16}
                color={isToolActive ? theme.colors.pink[6] : theme.colors.gray[6]}
              />
            </Button>
          </Menu.Target>
        </Tooltip>

        <Menu.Dropdown
          sx={getNodeDropdownSharedStyles}
          px="xs"
          onMouseLeave={() => {
            if (toolsMenuHandlers) {
              toolsMenuHandlers.close();
            }
          }}
        >
          <Text size="xs" fw={500} mb="xs">
            Agent Tools
          </Text>

          <Stack spacing="xs">
            <Group>
              <Group spacing={6} align="center">
                <IconWorld
                  size={16}
                  style={{
                    marginTop: -2,
                  }}
                />

                <Text size="xs" color="dimmed">
                  Web Search
                </Text>

                <Box mt={2}>
                  <Tooltip
                    multiline
                    maw={200}
                    withinPortal
                    label="Enable the AI to search the web for up-to-date information when generating responses"
                    color="dark.7"
                  >
                    <IconInfoCircle size={14} style={{ cursor: 'help' }} opacity={0.5} />
                  </Tooltip>
                </Box>
              </Group>

              <Switch
                ml="auto"
                size="xs"
                checked={!!data.webSearchEnabled}
                onChange={(event) => handleWebSearchChange(event.currentTarget.checked)}
              />
            </Group>

            <Group>
              <Group spacing={6} align="center">
                <IconBrain
                  size={14}
                  style={{
                    marginTop: -2,
                  }}
                />

                <Text size="xs" color="dimmed">
                  Posts Memory
                </Text>

                <Box mt={2}>
                  <Tooltip
                    multiline
                    maw={200}
                    withinPortal
                    label="Enable the agent to query your posting history e.g., for better compliance with platform rules"
                    color="dark.7"
                  >
                    <IconInfoCircle size={14} style={{ cursor: 'help' }} opacity={0.5} />
                  </Tooltip>
                </Box>
              </Group>

              <Switch
                ml="auto"
                size="xs"
                checked={!!data.memory}
                onChange={(event) => handleMemoryToggle(event.currentTarget.checked)}
              />
            </Group>
          </Stack>
        </Menu.Dropdown>
      </Menu>

      <Menu
        shadow="md"
        position="bottom-start"
        opened={sourcesMenuOpened}
        onChange={sourcesMenuHandlers.toggle}
      >
        <Tooltip
          label="Sources"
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
              size="xs"
              compact
              color="gray"
              variant="subtle"
              onMouseEnter={() => {
                if (modelMenuOpened) {
                  modelMenuHandlers.close();
                }
                if (toneMenuOpened) {
                  toneMenuHandlers.close();
                }
                if (temperatureMenuOpened) {
                  temperatureMenuHandlers.close();
                }
                if (toolsMenuOpened) {
                  toolsMenuHandlers.close();
                }
                if (memoryMenuOpened) {
                  memoryMenuHandlers.close();
                }
              }}
            >
              <IconBook
                size={16}
                color={selectedSourcesCount > 0 ? theme.colors.pink[6] : theme.colors.gray[6]}
              />

              {selectedSourcesCount > 0 && (
                <Text size="xs" ml={4} c="dimmed" mt={2}>
                  {selectedSourcesCount}
                </Text>
              )}
            </Button>
          </Menu.Target>
        </Tooltip>

        <Menu.Dropdown
          px="xs"
          sx={getNodeDropdownSharedStyles}
          onMouseLeave={() => {
            if (sourcesMenuHandlers) {
              sourcesMenuHandlers.close();
            }
          }}
        >
          <Group position="apart" align="start">
            <Text size="xs" fw={500}>
              Sources
            </Text>

            {sources.length > 0 && (
              <MotionUnstyledButton
                px="xs"
                py={3}
                onClick={() => {
                  updateNodeData(id, { ...data, selectedSourceIds: sources.map((s) => s.id) });
                }}
                whileTap={{ scale: 0.98 }}
                sx={(currentTheme) => ({
                  fontWeight: 500,
                  fontSize: currentTheme.fontSizes.xs,
                  color: currentTheme.colors.pink[6],
                })}
              >
                Select all
              </MotionUnstyledButton>
            )}
          </Group>

          {sources.length === 0 ? (
            <Group spacing="xs" py="xs">
              <IconInfoCircle size={14} style={{ cursor: 'help' }} opacity={0.5} />
              <Text size="xs" color="dimmed" ta="center">
                No ready sources available
              </Text>
            </Group>
          ) : (
            <ScrollArea.Autosize mah={400} type="scroll" className="nowheel nodrag" py="sm" pl="xs">
              <Stack>
                {sources.map((source) => (
                  <Checkbox
                    size="sm"
                    key={source.id}
                    checked={validSelectedSourceIds.includes(source.id)}
                    onChange={(event) => handleSourceToggle(source.id, event.currentTarget.checked)}
                    label={
                      <>
                        <Box mt={-4}>
                          <Text size="sm" fw={500} lineClamp={1}>
                            {titleCase(source.data.title)}
                          </Text>

                          <Box w={300}>
                            {source.data.description && (
                              <Text size="sm" color="dimmed" lineClamp={2}>
                                {source.data.description}
                              </Text>
                            )}
                          </Box>
                        </Box>
                      </>
                    }
                  />
                ))}
              </Stack>
            </ScrollArea.Autosize>
          )}
        </Menu.Dropdown>
      </Menu>

      {data.memory && (
        <Menu
          shadow="md"
          width={350}
          position="bottom-start"
          opened={memoryMenuOpened}
          onChange={memoryMenuHandlers.toggle}
        >
          <Tooltip
            label="Memory Configuration"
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
                compact
                size="xs"
                color="gray"
                variant="subtle"
                onMouseEnter={() => {
                  if (modelMenuOpened) {
                    modelMenuHandlers.close();
                  }
                  if (toneMenuOpened) {
                    toneMenuHandlers.close();
                  }
                  if (temperatureMenuOpened) {
                    temperatureMenuHandlers.close();
                  }
                  if (toolsMenuOpened) {
                    toolsMenuHandlers.close();
                  }
                  if (sourcesMenuOpened) {
                    sourcesMenuHandlers.close();
                  }
                }}
              >
                <IconBrain size={16} color={theme.colors.pink[6]} />
              </Button>
            </Menu.Target>
          </Tooltip>

          <Menu.Dropdown
            px="xs"
            maw={280}
            sx={getNodeDropdownSharedStyles}
            onMouseLeave={() => {
              if (memoryMenuHandlers) {
                memoryMenuHandlers.close();
              }
            }}
          >
            <Text size="xs" fw={500} mb="xs">
              Memory Configuration
            </Text>

            <PlatformAccountSelector
              initialPlatform={data.memory.platform}
              connectedAccounts={connectedAccounts}
              onAccountChange={handleMemoryAccountChange}
              connectedAccountId={data.memory.connectedAccountId}
            />
          </Menu.Dropdown>
        </Menu>
      )}

      <Divider variant="solid" orientation="vertical" size="xs" />

      <DeleteNode handleDelete={() => deleteNode(id)} />
    </NodeToolbarContainer>
  );
};
