import {
  Box,
  Group,
  Modal,
  Text,
  Image,
  Loader,
  Container,
  ActionIcon,
  ScrollArea,
} from '@mantine/core';
import { ReactNode } from 'react';
import { IconArrowLeft, IconAlertCircle } from '@tabler/icons-react';

import { assertNever } from '@app/utils/assertNever';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Popup } from '@app/ui-lib/components/Popup/Popup';
import { MotionStack } from '@app/ui-lib/components/MotionStack';

import { useAIChat } from '../Chat.hooks/useAIChat';
import { ChatConfig, ChatUIConfig } from '../Chat.types/ChatConfig';

import { ChatInput } from './ChatInput';
import { ChatMessage } from './ChatMessage';

type ChatInterfaceProps = {
  isOpen: boolean;
  onClose: () => void;
  chatConfig: ChatConfig;
  uiConfig: ChatUIConfig;

  children?: ReactNode;
  onErrorReset?: () => void;
};

const formatTimestamp = () => {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const ChatInterface = ({
  isOpen,
  onClose,
  chatConfig,
  uiConfig,
  children,
}: ChatInterfaceProps) => {
  const { input, error, status, messages, handleSubmit, handleInputChange, scrollAreaViewportRef } =
    useAIChat(chatConfig);

  return (
    <Popup isOpen={isOpen} onClose={onClose} size="md" fullScreen>
      <Modal.Header
        pb="xs"
        sx={{
          paddingLeft: 0,
          background: 'transparent',
        }}
      >
        <ActionIcon
          size="xl"
          radius="xl"
          color="gray"
          onClick={onClose}
          sx={{ position: 'absolute', left: 50, top: 10 }}
        >
          <IconArrowLeft size={25} />
        </ActionIcon>
      </Modal.Header>

      <Popup.Body>
        <Box
          sx={{
            inset: 0,
            opacity: 0.05,
            position: 'absolute',
            background: "url('/images/noise.png') center center repeat",
          }}
        />

        <Container size="sm" pos="relative">
          <ScrollArea
            pb="150px"
            type="never"
            h="calc(100vh - 100px)"
            viewportRef={scrollAreaViewportRef}
          >
            <MotionStack p="md" spacing="xl">
              {messages.map((msg, index) => (
                <ChatMessage
                  key={msg.id}
                  message={msg}
                  initialContent={index === 0 ? uiConfig.initialContent : undefined}
                  oneClickReplyEnabled={uiConfig.oneClickReplyEnabled ?? false}
                />
              ))}

              {(() => {
                switch (status) {
                  case 'ready':
                  case 'streaming':
                    return null;

                  case 'submitted':
                    return (
                      <FadeIn>
                        <Group align="flex-start">
                          <Image src="/images/brand/icon.png" width={25} height={25} radius="50%" />
                          <Box
                            px="md"
                            py="xs"
                            sx={(t) => ({
                              position: 'relative',
                              borderRadius: t.radius.xl,
                              background: t.colors.dark[7],
                            })}
                          >
                            <Group spacing="sm" align="center">
                              {uiConfig.loadingText && (
                                <Text size="md">{uiConfig.loadingText}</Text>
                              )}

                              <Loader size="sm" variant="dots" />
                            </Group>
                          </Box>
                        </Group>
                      </FadeIn>
                    );

                  case 'error':
                    return (
                      <FadeIn>
                        <Group align="flex-start">
                          <Image src="/images/brand/icon.png" width={25} height={25} radius="50%" />
                          <Box
                            px="md"
                            py="xs"
                            sx={(t) => ({
                              position: 'relative',
                              borderRadius: t.radius.xl,
                              background: t.colors.dark[7],
                            })}
                          >
                            <Group spacing={6} align="center">
                              <IconAlertCircle size={18} color="red" />
                              <Text size="md" color="red">
                                {error}
                              </Text>
                            </Group>
                          </Box>
                        </Group>
                      </FadeIn>
                    );

                  default:
                    return assertNever(status);
                }
              })()}

              {children}
            </MotionStack>
          </ScrollArea>

          <Box
            sx={(t) => ({
              right: 0,
              left: 0,
              bottom: 0,
              position: 'fixed',
              padding: t.spacing.md,
            })}
          >
            <Container size="sm">
              <ChatInput
                value={input}
                onSubmit={handleSubmit}
                onChange={handleInputChange}
                disabled={status !== 'ready'}
                placeholder={uiConfig.placeholder}
              />
            </Container>
          </Box>
        </Container>
      </Popup.Body>
    </Popup>
  );
};
