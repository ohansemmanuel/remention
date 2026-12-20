import { titleCase } from 'title-case';
import { Carousel } from '@mantine/carousel';
import { useMediaQuery } from '@mantine/hooks';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IconSparkles, IconRuler, IconFileText, IconBrain, IconTool } from '@tabler/icons-react';
import { Box, Text, Flex, Stack, Image, Button, Tooltip, Divider, Space } from '@mantine/core';

import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Drawer } from '@app/ui-lib/components/Drawer';
import { GentleFade } from '@app/ui-lib/components/GentleFade';
import { ChatModel } from '@app/domains/Chat/Chat.types/ChatModel';
import { getFirstAndLastName } from '@app/utils/getFirstAndLastName';
import { Project } from '@app/domains/Project/Project.types/Project';
import { ChatTool } from '@app/domains/Chat/Chat.constants/chatInputTools';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { TonePreset } from '@app/domains/CustomTone/CustomTone.types/TonePreset';
import { useLoggedInUser } from '@app/domains/User/User.hooks/useLoggedInUser';
import { Mention, EnrichedMention } from '@app/domains/Mention/Mention.types/Mention';
import { CustomToneId } from '@app/domains/CustomTone/CustomTone.types/CustomToneId';

import { MentionReplyChat } from './MentionReplyChat';

type MentionReplyAgentProps = {
  token: string | null;
  selectedTools: ChatTool[];
  selectedModel: ChatModel;
  activeProject: Project;
  characterLimit: number;
  selectedTone: TonePreset | CustomToneId;
  activeMention: Mention | EnrichedMention;

  onChatStarted?: () => void;
  resetOpenPopups: () => void;
  onCreateCustomTone: () => void;
  onCloseParentDrawer?: () => void;
  onOpenToneSelector?: () => void;
  onOpenModelSelector?: () => void;
  onOpenToolSelector?: () => void;
  onOpenCharacterLimit?: () => void;
  onOpenReplyInstructions: () => void;
  toggleTool: (tool: ChatTool) => void;
  onOpenOneClickReply?: (replyText: string) => void;
  onToneSelect: (tone: TonePreset | CustomToneId) => void;
  onModelSelect: (model: ChatModel) => void;
};

type State =
  | {
      type: 'initial';
    }
  | {
      type: 'agent_chat';
    };

const greetings: ReadonlyArray<(name: string) => string> = [
  (name) => `Hi, ${name}! Want me to whip up a reply?`,
  (name) => `Hello ${name}! 😀 Ready for me to generate a reply?`,
  (name) => `Hey ${name}, should I draft a quick response? 😀`,
  (name) => `✋🏼 ${name} ! Need a hand crafting a reply?`,
  (name) => `Hiya ${name}, would you like a smart reply? ✨`,
  (name) => `${name}, shall I spin up a polished response? 🎯`,
  (name) => `Hi ${name}! Want a reply tailored to this mention?`,
  (name) => `Greetings, ${name}! Should I compose a response? `,
  (name) => `What do you think, ${name}? Generate a reply now?`,
  (name) => `Ready when you are, ${name} 🏃. Should i draft a reply?`,
  (name) => `Let me cook up a reply for you, ${name} 🧑‍🍳`,
  (name) => `Let me jump in, ${name} 😜? I can craft a response`,
];

const callToActions: ReadonlyArray<string> = [
  'Yes, generate it',
  "Yeah, let's cook",
  "Let's do it",
  'Create reply',
  'Draft it for me',
  'Write a response',
  'Spin up a reply',
  'Craft reply',
  'Go for it',
  'Make it happen',
  'Sounds good',
  'Get started',
  'Help me reply',
];

const formatToneDisplay = (tone: TonePreset | CustomToneId): string => {
  if (typeof tone === 'string') {
    return titleCase(tone);
  }
  return 'Custom';
};

const formatCharacterLimitDisplay = (limit: number): string => {
  if (limit >= 1000) {
    return `${(limit / 1000).toFixed(1)}k`;
  }
  return limit.toString();
};

const formatModelDisplay = (model: ChatModel): string => {
  switch (model) {
    case 'min':
      return 'Min';
    case 'medium':
      return 'Medium';
    case 'max':
      return 'Max';
    default:
      return model;
  }
};

export const MentionReplyAgent = ({
  token,
  onModelSelect,
  onToneSelect,
  onChatStarted,
  activeMention,
  activeProject,
  toggleTool,
  selectedTools,
  selectedTone,
  selectedModel,
  characterLimit,
  resetOpenPopups,
  onCreateCustomTone,
  onOpenToneSelector,
  onOpenModelSelector,
  onOpenToolSelector,
  onCloseParentDrawer,
  onOpenOneClickReply,
  onOpenCharacterLimit,
  onOpenReplyInstructions,
}: MentionReplyAgentProps) => {
  const user = useLoggedInUser();
  const hasChatStarted = useRef(false);
  const largeScreen = useMediaQuery('(min-width: 100em)');

  const [state, setState] = useState<State>({ type: 'initial' });

  const [firstName] = getFirstAndLastName(user.name);
  const displayName = titleCase(firstName || 'Stranger');

  const selectedGreetingIndex = useMemo(() => Math.floor(Math.random() * greetings.length), []);
  const selectedCallToActionIndex = useMemo(
    () => Math.floor(Math.random() * callToActions.length),
    []
  );

  const greetingText = greetings[selectedGreetingIndex](displayName);
  const callToActionText = callToActions[selectedCallToActionIndex];

  useEffect(() => {
    if (hasChatStarted.current) return;

    if (state.type === 'agent_chat' && onChatStarted) {
      onChatStarted?.();
      hasChatStarted.current = true;
    }
  }, [state.type, onChatStarted]);

  return (
    <>
      <FadeIn key="initial">
        <Stack>
          <Flex align="flex-start" pos="relative">
            <Tooltip color="dark" position="bottom" label="Remention AI">
              <Image
                mr="xs"
                mt="xs"
                width={30}
                height={30}
                radius="50%"
                src="/images/brand/icon.png"
              />
            </Tooltip>

            <Stack pt="xs" spacing="sm">
              <Text maw="80%" size="md" opacity={0.8}>
                {greetingText}
              </Text>

              <Box my="sm">
                <Button
                  size="sm"
                  color="pink"
                  onClick={() => {
                    resetOpenPopups();
                    setState({ type: 'agent_chat' });
                  }}
                >
                  {callToActionText}
                </Button>
              </Box>

              {/* Configuration options */}
              <Stack maw={largeScreen ? '100%' : 350}>
                <Divider my="xs" label="Or configure" labelPosition="center" opacity={0.5} />

                <Carousel
                  maw="100%"
                  align="start"
                  slideGap="xs"
                  slideSize="33.333333%"
                  slidesToScroll={1}
                  styles={{
                    control: {
                      border: 'none',
                      color: 'white',
                      opacity: 0.8,
                      transition: 'opacity 0.2s',
                      backgroundColor: 'rgba(0, 0, 0, 0.6)',
                      '&:hover': {
                        opacity: 1,
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                      },
                      '&[data-inactive]': {
                        opacity: 0,
                        cursor: 'default',
                      },
                    },
                    controls: {
                      top: '70%',
                      transform: 'translateY(-50%)',
                    },
                  }}
                >
                  <Carousel.Slide>
                    <Stack spacing="xs">
                      <Text size="xs" color="dimmed">
                        Character limit
                      </Text>
                      <TranslucentButton
                        size="sm"
                        color="green"
                        onClick={() => {
                          resetOpenPopups();
                          onOpenCharacterLimit?.();
                        }}
                        leftIcon={<IconRuler size={18} />}
                      >
                        <GentleFade key={characterLimit}>
                          <Text size="xs">{formatCharacterLimitDisplay(characterLimit)}</Text>
                        </GentleFade>
                      </TranslucentButton>
                    </Stack>
                  </Carousel.Slide>

                  <Carousel.Slide>
                    <Stack spacing="xs">
                      <Text size="xs" color="dimmed">
                        Tone
                      </Text>
                      <TranslucentButton
                        size="sm"
                        color="blue"
                        onClick={() => {
                          resetOpenPopups();
                          onOpenToneSelector?.();
                        }}
                        leftIcon={<IconSparkles size={20} />}
                      >
                        <GentleFade key={selectedTone}>
                          <Text size="xs">{formatToneDisplay(selectedTone)}</Text>
                        </GentleFade>
                      </TranslucentButton>
                    </Stack>
                  </Carousel.Slide>

                  <Carousel.Slide>
                    <Stack spacing="xs">
                      <Text size="xs" color="dimmed">
                        Intelligence
                      </Text>
                      <TranslucentButton
                        size="sm"
                        color="grape"
                        onClick={() => {
                          resetOpenPopups();
                          onOpenModelSelector?.();
                        }}
                        leftIcon={<IconBrain size={18} />}
                      >
                        <GentleFade key={selectedModel}>
                          <Text size="xs">{formatModelDisplay(selectedModel)}</Text>
                        </GentleFade>
                      </TranslucentButton>
                    </Stack>
                  </Carousel.Slide>

                  <Carousel.Slide>
                    <Stack spacing="xs">
                      <Text size="xs" color="dimmed">
                        Global instructions
                      </Text>
                      <TranslucentButton
                        size="sm"
                        color="yellow"
                        onClick={() => {
                          resetOpenPopups();
                          onOpenReplyInstructions?.();
                        }}
                        leftIcon={<IconFileText size={20} />}
                      >
                        <GentleFade
                          key={`global-reply-instructions-${
                            activeProject.replyInstruction?.length ?? 0
                          } `}
                        >
                          <Text size="xs">Instructions</Text>
                        </GentleFade>
                      </TranslucentButton>
                    </Stack>
                  </Carousel.Slide>

                  <Carousel.Slide>
                    <Stack spacing="xs">
                      <Text size="xs" color="dimmed">
                        Tools
                      </Text>
                      <TranslucentButton
                        size="sm"
                        color="violet"
                        onClick={() => {
                          resetOpenPopups();
                          onOpenToolSelector?.();
                        }}
                        leftIcon={<IconTool size={18} />}
                      >
                        <GentleFade key={selectedTools.length}>
                          <Text size="xs">{selectedTools.length} selected</Text>
                        </GentleFade>
                      </TranslucentButton>
                    </Stack>
                  </Carousel.Slide>
                </Carousel>

                <Space h="xl" />
              </Stack>
            </Stack>
          </Flex>
        </Stack>
      </FadeIn>

      <Drawer
        nested
        opened={state.type === 'agent_chat'}
        onClose={() => setState({ type: 'initial' })}
        onCloseAll={() => {
          setState({ type: 'initial' });
          onCloseParentDrawer?.();
        }}
      >
        <MentionReplyChat
          token={token}
          toggleTool={toggleTool}
          selectedTools={selectedTools}
          onModelSelect={onModelSelect}
          onToneSelect={onToneSelect}
          selectedTone={selectedTone}
          selectedModel={selectedModel}
          activeMention={activeMention}
          activeProject={activeProject}
          characterLimit={characterLimit}
          onCreateCustomTone={onCreateCustomTone}
          onOpenOneClickReply={onOpenOneClickReply}
          onOpenCharacterLimit={onOpenCharacterLimit}
        />
      </Drawer>
    </>
  );
};
