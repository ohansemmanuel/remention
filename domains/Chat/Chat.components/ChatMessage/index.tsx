import { UIMessage } from 'ai';
import { Stack } from '@mantine/core';
import React, { useState } from 'react';

import { assertNever } from '@app/utils/assertNever';

import { MessageActions } from './MessageActions';
import { UserChatMessage } from './UserChatMessage';
import { AIChatTextMessage } from './AIChatMessage';
import { AIChatWebSearch } from './AIChatWebSearch';
import { AIChatSourceSearch } from './AISourceChat';
import { AIChatReasoningMessage } from './AIChatReasoningMessage';

type ChatMessageProps = {
  message: UIMessage;
  oneClickReplyEnabled: boolean;

  initialContent?: string;
  isLast?: boolean;
  isLoading?: boolean;

  onCopy?: () => void;
  onRegenerate?: () => void;
  onOneClickReply?: (replyText: string) => void;
  onUpdateMessageText?: (messageId: string, nextText: string) => void;
};

export const ChatMessage = ({
  message,
  onCopy,
  isLoading,
  onRegenerate,
  isLast = false,
  onOneClickReply,
  onUpdateMessageText,
  oneClickReplyEnabled,
}: ChatMessageProps) => {
  const [isEditingAssistantMessage, setIsEditingAssistantMessage] = useState(false);

  const isLastAssistantMessage = message.role === 'assistant' && isLast;

  switch (message.role) {
    case 'system':
      return null;

    case 'user':
      return <UserChatMessage message={message} />;

    case 'assistant':
      return (
        <Stack spacing={1}>
          {message.parts.map((part) => {
            switch (part.type) {
              case 'tool-webSearch': {
                return <AIChatWebSearch message={part} />;
              }

              case 'tool-searchSource': {
                return <AIChatSourceSearch message={part} />;
              }

              case 'reasoning':
                return <AIChatReasoningMessage message={part} />;

              case 'text':
                return (
                  <>
                    <AIChatTextMessage
                      id={message.id}
                      message={part}
                      isEditing={isEditingAssistantMessage}
                      onUpdateMessageText={onUpdateMessageText}
                      onEditingChange={setIsEditingAssistantMessage}
                    />

                    <MessageActions
                      id={message.id}
                      text={part.text}
                      onCopy={onCopy}
                      isLoading={isLoading}
                      onRegenerate={onRegenerate}
                      onOneClickReply={onOneClickReply}
                      onEdit={() => {
                        setIsEditingAssistantMessage(true);
                      }}
                      oneClickReplyEnabled={oneClickReplyEnabled}
                      isActive={isLastAssistantMessage && !isLoading}
                    />
                  </>
                );
            }
          })}
        </Stack>
      );

    default:
      return assertNever(message.role);
  }
};
