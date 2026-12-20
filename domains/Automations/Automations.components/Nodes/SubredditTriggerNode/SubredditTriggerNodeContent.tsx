import {
  Box,
  Text,
  rem,
  Menu,
  Radio,
  Stack,
  Space,
  Button,
  Group,
  Slider,
  Anchor,
  Divider,
  Tooltip,
  Indicator,
  ActionIcon,
  SegmentedControl,
  useMantineTheme,
} from '@mantine/core';
import {
  IconPlus,
  IconTrash,
  IconTestPipe,
  IconInfoCircle,
  IconBrandReddit,
} from '@tabler/icons-react';
import React, { useMemo, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import { useForm } from '@mantine/form';
import { useDisclosure } from '@mantine/hooks';

import { Popup } from '@app/ui-lib/components/Popup';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { KARMA_FRIENDLY_SUBREDDITS } from '@app/domains/Automations/Automation.constants/karmaFriendlySubreddits';

import { UseCustomRedditPostURL } from '../UseCustomRedditPostURL';
import { NodeToolbarContainer } from '../../NodeToolbarContainer';
import { getNodeDropdownSharedStyles } from '../../../Automation.utils/getNodeDropdownSharedStyles';

import {
  SUBREDDIT_PROMPTS,
  SUBREDDIT_TOOLS,
  hasSubredditVariants,
  getSubredditVariants,
} from '../GenerateOrModifyTextNode/constants';

import { SubredditTriggerData } from './types';
import { DeleteNode } from '../../DeleteNode';

type SubredditTriggerNodeContentProps = {
  id: string;
  selected: boolean;
  parentHovered: boolean;
  data: SubredditTriggerData;
  deleteNode: (nodeId: string) => void;
  updateNodeData: (nodeId: string, newData: SubredditTriggerData) => void;
};

type CustomSubredditFormValues = {
  subredditName: string;
};

export const SubredditTriggerNodeContent = ({
  id,
  data,
  selected,
  deleteNode,
  parentHovered,
  updateNodeData,
}: SubredditTriggerNodeContentProps) => {
  const theme = useMantineTheme();
  const reactFlow = useReactFlow();

  const [menuOpened, menuHandlers] = useDisclosure(false);
  const [updatePromptPopupOpened, updatePromptPopupHandlers] = useDisclosure(false);
  const [testUrlPopupOpened, testUrlPopupHandlers] = useDisclosure(false);
  const [customSubredditPopupOpened, customSubredditPopupHandlers] = useDisclosure(false);
  const [selectedSubreddit, setSelectedSubreddit] = useState<string | null>(null);

  // Custom subreddit form using Mantine's useForm
  const customSubredditForm = useForm<CustomSubredditFormValues>({
    initialValues: {
      subredditName: '',
    },
    validate: {
      subredditName: (value) => {
        if (!value.trim()) {
          return 'Subreddit name cannot be empty';
        }

        // Remove r/ prefix if present for validation
        const cleanName = value.replace(/^r\//, '').trim();

        if (!cleanName) {
          return 'Subreddit name cannot be empty';
        }

        // Basic validation for valid subreddit name format
        if (!/^[A-Za-z0-9_]+$/.test(cleanName)) {
          return 'Subreddit name can only contain letters, numbers, and underscores';
        }

        if (cleanName.length > 21) {
          return 'Subreddit name cannot be longer than 21 characters';
        }

        // Check if it already exists in predefined list
        if (KARMA_FRIENDLY_SUBREDDITS.includes(cleanName as any)) {
          return 'This subreddit is already available in the default options';
        }

        // Check for duplicates in advanced mode
        if (data.mode === 'advanced') {
          const existing = data.subredditRatios ?? [];

          if (existing.some((r) => r.name === cleanName)) {
            return 'This subreddit is already added';
          }
        }

        return null;
      },
    },
  });

  // Helper function to check if a subreddit is custom (not in the predefined list)
  const isCustomSubreddit = (subredditName: string) => {
    return !KARMA_FRIENDLY_SUBREDDITS.includes(subredditName as any);
  };

  const handleSubredditChange = (newSubreddit: string) => {
    updateNodeData(id, {
      ...data,
      mode: 'standard',
      subreddit: newSubreddit,
      subredditRatios: undefined,
    });

    setSelectedSubreddit(newSubreddit);

    if (KARMA_FRIENDLY_SUBREDDITS.some((subreddit) => subreddit === newSubreddit)) {
      const nodes = reactFlow.getNodes();

      const promptNodes = nodes.filter(
        (node) => node.type === 'action' && node.data.variant === 'generate_or_modify_text'
      );

      if (promptNodes.length === 0) {
        return;
      }

      if (promptNodes.length > 1) {
        return;
      }

      updatePromptPopupHandlers.open();
    }
  };

  const handleCustomSubredditSubmit = (values: CustomSubredditFormValues) => {
    // Clean the input (remove r/ if present)
    const cleanName = values.subredditName.replace(/^r\//, '').trim();

    if (data.mode === 'advanced') {
      // Add to advanced mode
      const existing = data.subredditRatios ?? [];
      const remaining = 100 - existing.reduce((sum, r) => sum + r.ratio, 0);
      const newRatio = remaining > 0 ? remaining : 0;
      const updated = [...existing, { name: cleanName, ratio: newRatio }];

      updateNodeData(id, { ...data, subredditRatios: updated });
    } else {
      // Add to standard mode
      handleSubredditChange(cleanName);
    }

    // Reset form and close popup
    customSubredditForm.reset();
    customSubredditPopupHandlers.close();
    menuHandlers.close();
  };

  const handleOpenCustomSubredditPopup = () => {
    customSubredditForm.reset();
    customSubredditPopupHandlers.open();
  };

  const handleCustomSubredditCancel = () => {
    customSubredditForm.reset();
    customSubredditPopupHandlers.close();
  };

  const handleUpdatePrompt = () => {
    if (!selectedSubreddit) return;

    const nodes = reactFlow.getNodes();

    const promptNodes = nodes.filter(
      (node) => node.type === 'action' && node.data.variant === 'generate_or_modify_text'
    );

    if (promptNodes.length === 0) {
      return;
    }

    if (promptNodes.length > 1) {
      return;
    }

    const promptNode = promptNodes[0];

    if (hasSubredditVariants(selectedSubreddit)) {
      const variants = getSubredditVariants(selectedSubreddit);

      // Use the first variant (Classic) as default
      if (variants.length > 0) {
        const firstVariant = variants[0];
        const subredditKey = selectedSubreddit.toLowerCase() as keyof typeof SUBREDDIT_TOOLS;
        const subredditTools = SUBREDDIT_TOOLS[subredditKey];

        reactFlow.updateNodeData(promptNode.id, {
          prompt: firstVariant.prompt,
          systemPrompt: firstVariant.systemPrompt,
          webSearchEnabled: subredditTools?.webSearchEnabled || false,
        });
      }
    } else {
      // Use default prompt for subreddits without variants
      const subredditKey = selectedSubreddit.toLowerCase() as keyof typeof SUBREDDIT_PROMPTS;

      if (Object.keys(SUBREDDIT_PROMPTS).includes(subredditKey)) {
        const subredditPrompt = SUBREDDIT_PROMPTS[subredditKey];
        const subredditTools = SUBREDDIT_TOOLS[subredditKey];

        if (subredditPrompt) {
          reactFlow.updateNodeData(promptNode.id, {
            prompt: subredditPrompt.prompt,
            systemPrompt: subredditPrompt.systemPrompt,
            webSearchEnabled: subredditTools.webSearchEnabled,
          });
        }
      }
    }

    updatePromptPopupHandlers.close();
  };

  const handleTestUrlSave = (url: string) => {
    if (url.trim() === '') {
      // Allow clearing the test URL
      updateNodeData(id, { ...data, testUrl: undefined });
    } else {
      updateNodeData(id, { ...data, testUrl: url.trim() });
    }
  };

  /**
   * Handle mode switch between standard/advanced
   */
  const handleModeChange = (newMode: 'standard' | 'advanced') => {
    const currentMode = data.mode ?? 'standard';

    if (newMode === currentMode) return;

    if (newMode === 'standard') {
      /**
       * When moving back to standard mode, keep the first subreddit (if any) as
       * the primary subreddit and reset ratios.
       */
      let firstSubreddit = 'Advice';

      if (data.mode === 'advanced') {
        const ratios = data.subredditRatios;
        firstSubreddit = ratios && ratios.length > 0 ? ratios[0].name : 'Advice';
      } else {
        firstSubreddit = data.subreddit ?? 'Advice';
      }

      updateNodeData(id, {
        ...data,
        mode: 'standard',
        subreddit: firstSubreddit,
        subredditRatios: undefined,
      });
    } else {
      // Initialise advanced config with current subreddit (or Advice as default)
      let initial = 'Advice';

      if (data.mode !== 'advanced') {
        initial = data.subreddit || 'Advice';
      }

      updateNodeData(id, {
        ...data,
        mode: 'advanced',
        subreddit: undefined,
        subredditRatios: [{ name: initial, ratio: 100 }],
      });
    }
  };

  /**
   * Update ratio for a subreddit ensuring that total remains 100.
   */
  const handleRatioChange = (index: number, newRatio: number) => {
    if (data.mode !== 'advanced') return;

    if (!data.subredditRatios) return;

    const ratiosCopy = [...data.subredditRatios];
    const currentTotal = ratiosCopy.reduce(
      (sum: number, r: { name: string; ratio: number }, i: number) =>
        i === index ? sum : sum + r.ratio,
      0
    );

    // Clamp so that sum does not exceed 100
    if (currentTotal + newRatio > 100) {
      newRatio = Math.max(0, 100 - currentTotal);
    }

    ratiosCopy[index] = { ...ratiosCopy[index], ratio: newRatio };

    updateNodeData(id, { ...data, subredditRatios: ratiosCopy });
  };

  const handleAddSubreddit = (name: string) => {
    if (data.mode !== 'advanced') return;

    const existing = data.subredditRatios ?? [];

    if (existing.some((r: { name: string; ratio: number }) => r.name === name)) return; // prevent duplicates

    const remaining =
      100 - existing.reduce((sum: number, r: { name: string; ratio: number }) => sum + r.ratio, 0);
    const newRatio = remaining > 0 ? remaining : 0;

    const updated = [...existing, { name, ratio: newRatio }];

    updateNodeData(id, { ...data, subredditRatios: updated });
  };

  const handleRemoveSubreddit = (index: number) => {
    if (data.mode !== 'advanced') return;

    if (!data.subredditRatios) return;

    const updated = data.subredditRatios.filter(
      (_: { name: string; ratio: number }, i: number) => i !== index
    );

    // Rebalance ratios equally
    if (updated.length > 0) {
      const equalRatio = Math.floor(100 / updated.length);
      const remainder = 100 - equalRatio * updated.length;

      const rebalanced = updated.map((r: { name: string; ratio: number }, i: number) => ({
        ...r,
        ratio: i === 0 ? equalRatio + remainder : equalRatio,
      }));

      updateNodeData(id, { ...data, subredditRatios: rebalanced });
    } else {
      // No subreddits left – fall back to standard mode
      const standardData: Extract<SubredditTriggerData, { mode?: 'standard' }> = {
        ...data,
        mode: 'standard',
        subreddit: 'Advice',
      };

      // Remove subredditRatios property for standard mode
      const { subredditRatios: _, ...cleanData } = standardData;
      updateNodeData(id, cleanData);
    }
  };

  const remainingRatio = useMemo(() => {
    if (data.mode !== 'advanced') return 0;

    const ratios = data.subredditRatios ?? [];

    return 100 - ratios.reduce((s: number, r: { name: string; ratio: number }) => s + r.ratio, 0);
  }, [data]);

  const hasFormErrors = Object.keys(customSubredditForm.errors).length > 0;

  return (
    <Box mb="xs">
      <NodeToolbarContainer show={parentHovered} selected={selected}>
        <Menu
          shadow="md"
          width={200}
          position="bottom-start"
          opened={menuOpened}
          onChange={menuHandlers.toggle}
        >
          <Tooltip
            label="Subreddit"
            position="top"
            color="dark.7"
            styles={{
              tooltip: {
                fontSize: 10,
              },
            }}
          >
            <Menu.Target>
              <ActionIcon radius="xl">
                <IconBrandReddit size={rem(16)} />
              </ActionIcon>
            </Menu.Target>
          </Tooltip>

          <Menu.Dropdown
            sx={getNodeDropdownSharedStyles}
            onMouseLeave={() => {
              if (menuHandlers) {
                menuHandlers.close();
              }
            }}
          >
            <Menu.Label>Subreddits</Menu.Label>
            <Radio.Group
              value={data.mode === 'advanced' ? '' : data.subreddit || ''}
              onChange={(value: string) => {
                handleSubredditChange(value);
                menuHandlers.close();
              }}
            >
              {KARMA_FRIENDLY_SUBREDDITS.map((subreddit) => (
                <Menu.Item key={subreddit}>
                  <Radio value={subreddit} label={subreddit} />
                </Menu.Item>
              ))}

              <Menu.Item onClick={handleOpenCustomSubredditPopup}>
                <Text size="sm" color="pink.5" weight={500}>
                  Custom...
                </Text>
              </Menu.Item>
            </Radio.Group>
          </Menu.Dropdown>
        </Menu>

        <Tooltip
          position="top"
          color="dark.7"
          styles={{
            tooltip: {
              fontSize: 10,
            },
          }}
          label="Test with a custom Reddit post"
        >
          <Group spacing={0}>
            <ActionIcon radius="xl" onClick={testUrlPopupHandlers.open}>
              <IconTestPipe size={rem(16)} />
            </ActionIcon>
            {data.testUrl && (
              <Indicator size={4} offset={6} position="bottom-end">
                {' '}
              </Indicator>
            )}
          </Group>
        </Tooltip>

        <Divider variant="solid" orientation="vertical" size="xs" />

        <DeleteNode handleDelete={() => deleteNode(id)} />
      </NodeToolbarContainer>

      <Group>
        <SegmentedControl
          size="xs"
          radius="xl"
          data={[
            { label: 'Standard', value: 'standard' },
            { label: 'Advanced', value: 'advanced' },
          ]}
          sx={(t) => ({
            border: 0,
            background: t.colors.dark[7],
          })}
          value={data.mode ?? 'standard'}
          onChange={(value) => handleModeChange(value as 'standard' | 'advanced')}
        />

        {data.mode === 'advanced' && (
          <Group spacing={4} align="flex-end" ml="auto">
            <Text size="xs" color={remainingRatio === 0 ? 'dimmed' : theme.colors.red[6]}>
              {100 - remainingRatio}%
            </Text>

            <Tooltip label="Total traffic split between subreddits" color="dark.7">
              <ActionIcon radius="xl" size="xs">
                <IconInfoCircle size={14} color={theme.colors.gray[6]} />
              </ActionIcon>
            </Tooltip>
          </Group>
        )}
      </Group>

      <FadeIn key={data.mode}>
        <Stack>
          {(!data.mode || data.mode === 'standard') && (
            <Box mt="xs">
              {(() => {
                const standardData = data as Extract<SubredditTriggerData, { mode?: 'standard' }>;
                return standardData.subreddit ? (
                  <Group>
                    <Text size="sm" align="center" c="dimmed">
                      Monitoring:
                    </Text>

                    <Anchor
                      ml="auto"
                      fw={500}
                      size="sm"
                      color="blue.6"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={`https://reddit.com/r/${standardData.subreddit}/new`}
                    >
                      {`r/${standardData.subreddit}`}
                    </Anchor>

                    {isCustomSubreddit(standardData.subreddit) && (
                      <ActionIcon
                        size="sm"
                        color="pink"
                        onClick={() => {
                          // Reset to default subreddit
                          handleSubredditChange('Advice');
                        }}
                      >
                        <IconTrash size={12} color={theme.colors.gray[6]} />
                      </ActionIcon>
                    )}
                  </Group>
                ) : (
                  <Text size="sm" color="dimmed" align="center">
                    Select a subreddit to monitor
                  </Text>
                );
              })()}
            </Box>
          )}

          {data.mode === 'advanced' && (
            <Stack spacing={4} mt="xl">
              <Stack spacing={30}>
                {(
                  (data as Extract<SubredditTriggerData, { mode: 'advanced' }>).subredditRatios ??
                  []
                ).map((sr, index) => (
                  <Group key={sr.name} align="center">
                    <Anchor
                      fw={500}
                      size="sm"
                      color="blue.6"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={`https://reddit.com/r/${sr.name}/new`}
                    >
                      r/{sr.name}
                    </Anchor>

                    <Box
                      sx={{
                        flex: 1,
                      }}
                    >
                      <Slider
                        min={0}
                        step={5}
                        max={100}
                        color="gray"
                        labelAlwaysOn
                        value={sr.ratio}
                        label={(v) => `${v}%`}
                        className="nowheel nodrag"
                        styles={(t) => ({
                          label: {
                            borderRadius: t.radius.lg,
                            background: t.colors.dark[9],
                          },
                        })}
                        onChange={(val) => handleRatioChange(index, val as number)}
                      />
                    </Box>

                    {/* Only allow deletion of custom subreddits or if it's not the last one */}
                    {(isCustomSubreddit(sr.name) ||
                      (data as Extract<SubredditTriggerData, { mode: 'advanced' }>).subredditRatios!
                        .length > 1) && (
                      <ActionIcon
                        size="sm"
                        ml="auto"
                        color="pink"
                        onClick={() => handleRemoveSubreddit(index)}
                      >
                        <IconTrash size={12} color={theme.colors.gray[6]} />
                      </ActionIcon>
                    )}
                  </Group>
                ))}
              </Stack>

              <Space h="sm" />

              {/* Add subreddit */}
              <Menu position="bottom-start" withinPortal shadow="md">
                <Menu.Target>
                  <Group ml="auto" mt="xl">
                    <TranslucentButton
                      size="xs"
                      color="pink"
                      leftIcon={<IconPlus size={12} />}
                      className="nowheel nodrag"
                    >
                      Add subreddit
                    </TranslucentButton>
                  </Group>
                </Menu.Target>

                <Menu.Dropdown sx={getNodeDropdownSharedStyles}>
                  {KARMA_FRIENDLY_SUBREDDITS.map((sub) => (
                    <Menu.Item key={sub} onClick={() => handleAddSubreddit(sub)}>
                      r/{sub}
                    </Menu.Item>
                  ))}

                  <Menu.Item onClick={handleOpenCustomSubredditPopup}>
                    <Text size="sm" color="pink.5" weight={500}>
                      Custom...
                    </Text>
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </Stack>
          )}
        </Stack>
      </FadeIn>

      {/* Custom Subreddit Popup */}
      <Popup isOpen={customSubredditPopupOpened} onClose={handleCustomSubredditCancel}>
        <Popup.Header>Add Custom Subreddit</Popup.Header>
        <Popup.Description>
          Enter the name of the subreddit you want to monitor. Make sure the subreddit exists and is
          publicly accessible
        </Popup.Description>

        <Space h="xl" />

        <Popup.Body>
          <form onSubmit={customSubredditForm.onSubmit(handleCustomSubredditSubmit)}>
            <Stack spacing="md">
              <TextInput
                placeholder="e.g., programming or r/programming"
                {...customSubredditForm.getInputProps('subredditName')}
              />

              <Button
                mt="xl"
                type="submit"
                disabled={hasFormErrors || !customSubredditForm.values.subredditName.trim()}
              >
                Add Subreddit
              </Button>
            </Stack>
          </form>
        </Popup.Body>
      </Popup>

      <Popup isOpen={updatePromptPopupOpened} onClose={updatePromptPopupHandlers.close}>
        <Popup.Header>Update Subreddit Prompt</Popup.Header>
        <Popup.Description>
          Do you want to update the prompt block to match the subreddit{' '}
          <Anchor
            target="_blank"
            rel="noopener noreferrer"
            href={`https://reddit.com/r/${selectedSubreddit}/new`}
          >
            r/{selectedSubreddit}
          </Anchor>
          ?
        </Popup.Description>

        <Space h="xl" />

        <Popup.Body>
          <Stack spacing="sm">
            <Button onClick={handleUpdatePrompt}>Yes, Update</Button>
          </Stack>
        </Popup.Body>
      </Popup>

      <UseCustomRedditPostURL
        open={testUrlPopupOpened}
        onSave={handleTestUrlSave}
        initialValue={data.testUrl || ''}
        onClose={testUrlPopupHandlers.close}
      />
    </Box>
  );
};
