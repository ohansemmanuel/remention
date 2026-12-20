import {
  Box,
  Text,
  Space,
  Group,
  Stack,
  Tooltip,
  Loader,
  Skeleton,
  Transition,
  NativeSelect,
  ActionIcon,
  useMantineTheme,
  SegmentedControl,
} from '@mantine/core';
import {
  IconX,
  IconArrowUp,
  IconMessage2,
  IconMaximize,
  IconArrowLeft,
  IconBrandReddit,
  IconMessage2Bolt,
  IconChevronRight,
} from '@tabler/icons-react';
import { useUser } from 'next-firebase-auth';
import { useCompletion } from '@ai-sdk/react';
import { useDisclosure } from '@mantine/hooks';
import React, { useState, useEffect } from 'react';

import { assertNever } from '@app/utils/assertNever';
import { Drawer } from '@app/ui-lib/components/Drawer';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { TextButton } from '@app/ui-lib/components/TextButton';
import { AnimatedPlaceholder } from '@app/ui-lib/components/AnimatedPlaceholder';

import { useApp } from '@app/ui-lib/contexts/AppContext';
import { LIST_VARIANT } from '@app/constants/motion';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { CustomTone } from '@app/domains/CustomTone/CustomTone.types/CustomTone';
import { isTonePreset } from '@app/domains/CustomTone/CustomTone.utils/isTonePreset';
import { PlatformAvatar } from '@app/domains/Mention/Mention.components/PlatformAvatar';
import { getToneInstructions } from '@app/domains/Reply/Reply.utils/getToneInstructions';
import { getCustomToneInstructions } from '@app/domains/Reply/Reply.utils/getCustomToneInstructions';
import { KARMA_FRIENDLY_SUBREDDITS } from '@app/domains/Automations/Automation.constants/karmaFriendlySubreddits';

import {
  NATURAL_REPLY,
  SUBREDDIT_PROMPTS,
  hasSubredditVariants,
  getSubredditVariants,
} from './constants';
import { GenerateOrModifyTextData } from './types';

type Props = {
  id: string;
  hovered: boolean;
  customTones: CustomTone[];
  data: GenerateOrModifyTextData;
  updateNodeData: (nodeId: string, newData: GenerateOrModifyTextData) => void;
} & (
  | {
      mode: 'advanced_subreddit_trigger';
      availableSubreddits: string[];
    }
  | {
      mode?: undefined;
    }
);

type State =
  | {
      type: 'idle';
    }
  | {
      type: 'busy';
    }
  | {
      type: 'subreddittor';
    }
  | {
      type: 'variants';
      subreddit: string;
    };

type FooterProps = {
  parentHovered: boolean;
  currentPrompt?: string;
  isProcessingNode: boolean;
  onRefinePrompt: (refinedPrompt: string) => void;
};

const Footer = ({
  parentHovered,
  currentPrompt,
  onRefinePrompt,
  isProcessingNode,
}: FooterProps) => {
  const user = useUser();

  const [userQuery, setUserQuery] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);

  const markInteractedOnce = () => {
    if (!hasInteracted) {
      setHasInteracted(true);
    }
  };

  const { complete, completion, isLoading } = useCompletion({
    api: '/api/automations/refine-prompt',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: {
      currentPrompt,
      userQuery,
    },
  });

  useEffect(() => {
    if (completion) {
      onRefinePrompt(completion);
    }
  }, [completion]);

  useEffect(() => {
    const getToken = async () => {
      const idToken = await user?.getIdToken();
      setToken(idToken || null);
    };

    getToken();
  }, [user]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userQuery.trim()) return;

    setUserQuery('');
    complete('');
  };

  return (
    <Box
      sx={(t) => ({
        borderTop: `1px solid ${t.colors.gray[9]}`,
      })}
    >
      <form onSubmit={handleSubmit}>
        <Group spacing="xs">
          <AnimatedPlaceholder
            duration={6}
            // show animated placeholder until user has interacted
            show={!hasInteracted && !userQuery.trim() && !isProcessingNode}
            text="Create or refine prompt with AI"
          >
            <Textarea
              size="md"
              autosize
              minRows={1}
              maxRows={4}
              autoFocus
              sx={{ flex: 1 }}
              inputProps={{
                border: 0,
              }}
              value={userQuery}
              className="nowheel nodrag"
              onChange={(e) => {
                markInteractedOnce();
                setUserQuery(e.currentTarget.value);
              }}
              onPaste={markInteractedOnce}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleSubmit(e as unknown as React.FormEvent);
                }
              }}
              // Only show standard placeholder after user has interacted
              placeholder={hasInteracted ? 'Create or refine prompt with AI' : ''}
            />
          </AnimatedPlaceholder>

          {isLoading ? (
            <Loader variant="dots" color="gray.6" size="sm" />
          ) : (
            <Transition mounted={parentHovered && !isLoading} transition="fade">
              {(styles) => (
                <ActionIcon
                  size="lg"
                  mr={3}
                  style={styles}
                  bg="gray.9"
                  type="submit"
                  disabled={isLoading}
                >
                  <IconArrowUp size={24} opacity={0.8} />
                </ActionIcon>
              )}
            </Transition>
          )}
        </Group>
      </form>
    </Box>
  );
};

const Loading = () => {
  return (
    <Stack spacing="sm">
      <Space h="xs" />
      <Skeleton height={15} width="35%" />
      <Skeleton height={15} width="30%" />
      <Skeleton height={15} width="30%" />
      <Space h="xs" />
    </Stack>
  );
};

type SubredditContextSelectorProps = {
  availableSubreddits: string[];
  selectedSubreddit: string | null;
  onSubredditChange: (subreddit: string) => void;
};

const SubredditContextSelector = ({
  availableSubreddits,
  selectedSubreddit,
  onSubredditChange,
}: SubredditContextSelectorProps) => {
  if (availableSubreddits.length === 0) {
    return null;
  }

  return (
    <NativeSelect
      size="xs"
      data={availableSubreddits.map((s) => ({ label: `r/${s}`, value: s }))}
      value={selectedSubreddit || availableSubreddits[0]}
      onChange={(e) => {
        onSubredditChange(e.currentTarget.value);
      }}
      icon={<PlatformAvatar platform="reddit" size={16} />}
      styles={(t) => ({
        input: {
          border: 0,
          background: 'transparent',
        },
      })}
    />
  );
};

export const GenerateOrModifyTextNodeContent = ({
  id,
  data,
  customTones,
  hovered,
  updateNodeData,
  ...restProps
}: Props) => {
  const theme = useMantineTheme();
  const { currentProject } = useApp();

  const [activeTab, setActiveTab] = useState<'prompt' | 'systemPrompt'>('prompt');
  const [drawerOpen, { close: closeDrawer, open: openDrawer }] = useDisclosure(false);
  const [state, setState] = useState<State>(data.prompt ? { type: 'busy' } : { type: 'idle' });

  const [selectedSubreddit, setSelectedSubreddit] = useState<string | null>(
    restProps.mode === 'advanced_subreddit_trigger' && restProps.availableSubreddits.length > 0
      ? restProps.availableSubreddits[0]
      : null
  );

  const isProcessingNode = data.runState?.status === 'loading';

  // Update selected subreddit when available subreddits change
  useEffect(() => {
    switch (restProps.mode) {
      case 'advanced_subreddit_trigger': {
        if (restProps.availableSubreddits.length > 0) {
          if (!selectedSubreddit || !restProps.availableSubreddits.includes(selectedSubreddit)) {
            setSelectedSubreddit(restProps.availableSubreddits[0]);
          }
        }
        break;
      }

      case undefined: {
        setSelectedSubreddit(null);
        break;
      }

      default: {
        return assertNever(restProps);
      }
    }
  }, [restProps.mode, selectedSubreddit]);

  // Get current prompt and system prompt based on context
  const getCurrentPrompt = () => {
    switch (restProps.mode) {
      case undefined: {
        return data.prompt || '';
      }

      case 'advanced_subreddit_trigger': {
        if (selectedSubreddit && data.subredditContexts) {
          const key = selectedSubreddit.toLowerCase();
          const context = data.subredditContexts[key];

          if (context) {
            return context.prompt || '';
          }
        }

        return '';
      }

      default: {
        return assertNever(restProps);
      }
    }
  };

  const getCurrentSystemPrompt = () => {
    switch (restProps.mode) {
      case undefined: {
        return data.systemPrompt || '';
      }

      case 'advanced_subreddit_trigger': {
        if (selectedSubreddit && data.subredditContexts) {
          const key = selectedSubreddit.toLowerCase();
          const context = data.subredditContexts[key];

          if (context) {
            return context.systemPrompt || '';
          }

          return '';
        }

        return '';
      }

      default: {
        return assertNever(restProps);
      }
    }
  };

  const currentPrompt = getCurrentPrompt();
  const currentSystemPrompt = getCurrentSystemPrompt();

  const updatePromptForCurrentContext = (newPrompt: string, type: 'prompt' | 'systemPrompt') => {
    switch (restProps.mode) {
      case 'advanced_subreddit_trigger': {
        if (selectedSubreddit) {
          const key = selectedSubreddit.toLowerCase();
          const currentContexts = data.subredditContexts || {};
          const updatedContexts = {
            ...currentContexts,
            [key]: {
              ...currentContexts[key],
              [type]: newPrompt,
            },
          };

          updateNodeData(id, {
            ...data,
            subredditContexts: updatedContexts,
          });
        }
        break;
      }

      case undefined: {
        // Standard mode - update the main prompts
        updateNodeData(id, {
          ...data,
          [type]: newPrompt,
        });
        break;
      }

      default: {
        assertNever(restProps);
      }
    }
  };

  const handleRefinePrompt = (refinedPrompt: string) => {
    if (state.type === 'idle') {
      setState({ type: 'busy' });
    }

    updatePromptForCurrentContext(refinedPrompt, activeTab);
  };

  const handleDrawerChange = (value: string) => {
    if (state.type === 'idle') {
      setState({ type: 'busy' });
    }

    updatePromptForCurrentContext(value, activeTab);
  };

  const handlePromptInputChange = (value: string) => {
    updatePromptForCurrentContext(value, activeTab);
  };

  switch (state.type) {
    case 'idle': {
      return (
        <FadeIn key="idle">
          <Stack spacing="xs">
            <MotionStack
              my="md"
              spacing="xs"
              initial="hidden"
              animate="visible"
              variants={LIST_VARIANT.parent}
            >
              <Text size="sm" color="dimmed" opacity={0.7} pl="xs">
                Start with ...
              </Text>

              <MotionBox variants={LIST_VARIANT.child}>
                <TextButton
                  size="sm"
                  variant="compact"
                  leftIcon={<IconMessage2Bolt size={16} />}
                  onClick={() => {
                    let toneInstructions = '';

                    const { selectedTone } = data;

                    if (isTonePreset(selectedTone)) {
                      toneInstructions = getToneInstructions(selectedTone);
                    } else {
                      const customTone = customTones.find((tone) => tone.id === selectedTone);

                      if (customTone) {
                        toneInstructions = getCustomToneInstructions(customTone);
                      }
                    }

                    if (!currentProject) {
                      throw new Error('No current project found');
                    }

                    const startingSystemPrompt = NATURAL_REPLY.systemPrompt;

                    const startingPrompt = NATURAL_REPLY.prompt(currentProject);

                    updateNodeData(id, {
                      ...data,
                      temperature: 0.4,
                      prompt: startingPrompt,
                      systemPrompt: startingSystemPrompt,
                    });

                    setState({ type: 'busy' });
                  }}
                >
                  Natural reply
                </TextButton>
              </MotionBox>

              <MotionBox variants={LIST_VARIANT.child}>
                <TextButton
                  size="sm"
                  variant="compact"
                  leftIcon={<IconMessage2 size={16} />}
                  onClick={() => {
                    setState({ type: 'busy' });
                  }}
                >
                  From scratch
                </TextButton>
              </MotionBox>

              <MotionBox variants={LIST_VARIANT.child}>
                <TextButton
                  size="sm"
                  variant="compact"
                  leftIcon={<IconBrandReddit size={16} />}
                  onClick={() => {
                    setState({ type: 'subreddittor' });
                  }}
                >
                  Subreddittor
                </TextButton>
              </MotionBox>
            </MotionStack>

            {/* Buggy. Disable for now */}
            {/* <Footer parentHovered={hovered} onRefinePrompt={handleRefinePrompt} /> */}
          </Stack>
        </FadeIn>
      );
    }

    case 'subreddittor': {
      return (
        <FadeIn key="subreddittor">
          <Stack spacing="xs">
            <Stack spacing="xs" my="md" align="flex-start">
              <Group pos="relative" w="100%">
                <ActionIcon
                  onClick={() => setState({ type: 'idle' })}
                  className="nowheel nodrag"
                  title="Back to options"
                  sx={{
                    position: 'absolute',
                    right: -10,
                    top: -20,
                  }}
                >
                  <IconX size={16} color={theme.colors.gray[6]} />
                </ActionIcon>

                <Text size="sm" color="dimmed" opacity={0.7}>
                  Select a subreddit...
                </Text>
              </Group>

              <MotionBox variants={LIST_VARIANT.parent} initial="hidden" animate="visible">
                {KARMA_FRIENDLY_SUBREDDITS.map((subreddit) => (
                  <MotionBox variants={LIST_VARIANT.child} key={subreddit}>
                    <TextButton
                      size="sm"
                      variant="compact"
                      onClick={() => {
                        if (hasSubredditVariants(subreddit)) {
                          setState({ type: 'variants', subreddit });
                        } else {
                          const s = subreddit.toLowerCase() as Lowercase<
                            (typeof KARMA_FRIENDLY_SUBREDDITS)[number]
                          >;

                          const subredditPrompt = SUBREDDIT_PROMPTS[s];

                          if (subredditPrompt) {
                            updateNodeData(id, {
                              ...data,
                              prompt: subredditPrompt.prompt,
                              systemPrompt: subredditPrompt.systemPrompt,
                            });

                            setState({ type: 'busy' });
                          }
                        }
                      }}
                      leftIcon={<IconBrandReddit size={16} />}
                      rightIcon={
                        hasSubredditVariants(subreddit) ? <IconChevronRight size={14} /> : undefined
                      }
                    >
                      r/{subreddit}
                    </TextButton>
                  </MotionBox>
                ))}
              </MotionBox>
            </Stack>

            <Footer
              parentHovered={hovered}
              onRefinePrompt={handleRefinePrompt}
              isProcessingNode={isProcessingNode}
            />
          </Stack>
        </FadeIn>
      );
    }

    case 'variants': {
      const variants = getSubredditVariants(state.subreddit);

      return (
        <FadeIn key="variants">
          <Stack spacing="xs">
            <Stack spacing="xs" my="md" align="flex-start">
              <Group pos="relative" w="100%">
                <ActionIcon
                  onClick={() => setState({ type: 'subreddittor' })}
                  className="nowheel nodrag"
                  title="Back to subreddits"
                  sx={{
                    position: 'absolute',
                    right: -10,
                    top: -20,
                  }}
                >
                  <IconArrowLeft size={16} color={theme.colors.gray[6]} />
                </ActionIcon>

                <Text size="sm" color="dimmed" opacity={0.7}>
                  Select a style for r/{state.subreddit}...
                </Text>
              </Group>

              <MotionBox variants={LIST_VARIANT.parent} initial="hidden" animate="visible">
                {variants.map((variant) => (
                  <MotionBox variants={LIST_VARIANT.child} key={variant.name}>
                    <TextButton
                      size="sm"
                      variant="compact"
                      onClick={() => {
                        updateNodeData(id, {
                          ...data,
                          prompt: variant.prompt,
                          systemPrompt: variant.systemPrompt,
                        });

                        setState({ type: 'busy' });
                      }}
                      leftIcon={<IconBrandReddit size={16} />}
                    >
                      {variant.name}
                    </TextButton>
                  </MotionBox>
                ))}
              </MotionBox>
            </Stack>

            <Footer
              parentHovered={hovered}
              onRefinePrompt={handleRefinePrompt}
              isProcessingNode={isProcessingNode}
            />
          </Stack>
        </FadeIn>
      );
    }

    case 'busy': {
      return (
        <FadeIn key="busy">
          <Stack spacing="xs">
            <Group position="apart" spacing="xs" noWrap>
              <Group noWrap>
                <SegmentedControl
                  data={[
                    { label: 'Prompt', value: 'prompt' },
                    { label: 'System', value: 'systemPrompt' },
                  ]}
                  sx={(t) => ({
                    border: 0,
                    background: t.colors.dark[7],
                  })}
                  value={activeTab}
                  onChange={(v: 'prompt' | 'systemPrompt') => {
                    setActiveTab(v);
                  }}
                  className="nowheel nodrag"
                  disabled={isProcessingNode}
                />
              </Group>

              <Group spacing={4} noWrap>
                <Tooltip label="Expand text area" color="dark.6">
                  <ActionIcon
                    size="md"
                    variant="subtle"
                    onClick={openDrawer}
                    title="Expand editor"
                    disabled={isProcessingNode}
                    className="nowheel nodrag"
                  >
                    <IconMaximize size={16} color={theme.colors.gray[6]} stroke={2} />
                  </ActionIcon>
                </Tooltip>

                <Tooltip label="Reset" color="dark.6">
                  <ActionIcon
                    size="md"
                    variant="subtle"
                    onClick={() => {
                      updateNodeData(id, {
                        ...data,
                        prompt: '',
                        systemPrompt: '',
                      });
                      setState({ type: 'idle' });
                    }}
                    title="Reset"
                    disabled={isProcessingNode}
                    className="nowheel nodrag"
                  >
                    <IconX size={18} color={theme.colors.gray[6]} />
                  </ActionIcon>
                </Tooltip>
              </Group>
            </Group>

            {restProps.mode === 'advanced_subreddit_trigger' && selectedSubreddit && (
              <Group pl={3} noWrap>
                <SubredditContextSelector
                  availableSubreddits={restProps.availableSubreddits}
                  selectedSubreddit={selectedSubreddit}
                  onSubredditChange={setSelectedSubreddit}
                />
              </Group>
            )}

            <Drawer
              opened={drawerOpen}
              onClose={closeDrawer}
              title={activeTab === 'prompt' ? 'Edit Prompt' : 'Edit System Prompt'}
            >
              <Stack h="100%">
                <Textarea
                  size="md"
                  minRows={31}
                  value={(() => {
                    switch (activeTab) {
                      case 'prompt':
                        return currentPrompt;

                      case 'systemPrompt':
                        return currentSystemPrompt;

                      default:
                        return assertNever(activeTab);
                    }
                  })()}
                  onChange={(e) => {
                    if (!isProcessingNode) {
                      handleDrawerChange(e.currentTarget.value);
                    }
                  }}
                  placeholder={
                    activeTab === 'prompt'
                      ? 'Prompt your AI agent here'
                      : 'System instructions for your AI agent'
                  }
                />
              </Stack>
            </Drawer>

            <FadeIn key={activeTab}>
              {activeTab === 'prompt' ? (
                <Textarea
                  autosize
                  size="sm"
                  minRows={5}
                  maxRows={5}
                  inputProps={{
                    border: 0,
                  }}
                  placeholder="Prompt your AI agent here"
                  value={currentPrompt}
                  onChange={(e) => {
                    if (!isProcessingNode) {
                      handlePromptInputChange(e.currentTarget.value);
                    }
                  }}
                  className="nowheel nodrag"
                />
              ) : (
                <Textarea
                  autosize
                  size="sm"
                  minRows={5}
                  maxRows={5}
                  inputProps={{
                    border: 0,
                  }}
                  value={currentSystemPrompt}
                  className="nowheel nodrag"
                  placeholder="System instructions for your AI agent"
                  onChange={(e) => {
                    if (!isProcessingNode) {
                      handlePromptInputChange(e.currentTarget.value);
                    }
                  }}
                />
              )}
            </FadeIn>

            <Footer
              parentHovered={hovered}
              isProcessingNode={isProcessingNode}
              onRefinePrompt={handleRefinePrompt}
              currentPrompt={activeTab === 'prompt' ? currentPrompt : currentSystemPrompt}
            />
          </Stack>
        </FadeIn>
      );
    }

    default:
      return assertNever(state);
  }
};

GenerateOrModifyTextNodeContent.Loading = Loading;
