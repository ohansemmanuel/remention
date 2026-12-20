import {
  Box,
  Flex,
  Group,
  Space,
  Text,
  Stack,
  Title,
  HoverCard,
  ScrollArea,
  TypographyStylesProvider,
} from '@mantine/core';
import { nanoid } from 'nanoid';
import { useQueryClient } from 'react-query';
import { useViewportSize, useDisclosure } from '@mantine/hooks';
import { useEffect, useMemo, useRef, useCallback } from 'react';

import { INSUFFICIENT_CREDITS_FOR_AI_REPLY_ERROR } from '@app/constants/credits';
import { getCreditBalanceQueryKey } from '@app/domains/Credits/Credits.api/getCreditBalance';

import { useAIChat } from '@app/domains/Chat/Chat.hooks/useAIChat';
import { Project } from '@app/domains/Project/Project.types/Project';
import { ChatInput } from '@app/domains/Chat/Chat.components/ChatInput';
import { ChatMessage } from '@app/domains/Chat/Chat.components/ChatMessage';
import { ChatLoading } from '@app/domains/Chat/Chat.components/ChatLoading';
import { ScrollFadeContainer } from '@app/ui-lib/components/ScrollFadeContainer';
import { ChatInputTools } from '@app/domains/Chat/Chat.components/ChatInputTools';
import { TonePreset } from '@app/domains/CustomTone/CustomTone.types/TonePreset';
import { Mention, EnrichedMention } from '@app/domains/Mention/Mention.types/Mention';
import { CustomToneId } from '@app/domains/CustomTone/CustomTone.types/CustomToneId';
import { REGENERATE_PROMPTS } from '@app/domains/Chat/Chat.constants/regeneratePrompts';
import { isSupportedOneClickPlatform } from '@app/domains/Social/Social.utils/isSupportedOneClickPlatform';
import { getNodeDropdownSharedStyles } from '@app/domains/Automations/Automation.utils/getNodeDropdownSharedStyles';

import { GentleFade } from '@app/ui-lib/components/GentleFade';
import { ChatModel } from '@app/domains/Chat/Chat.types/ChatModel';
import { ChatTool } from '@app/domains/Chat/Chat.constants/chatInputTools';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { ChatModelSelector } from '@app/domains/Chat/Chat.components/ChatModelSelector';
import { ToneReplySelector } from '@app/domains/Chat/Chat.components/ToneReplySelector';
import { getReadableNumeralCount } from '@app/ui-lib/utils/getReadableNumeralCount';

import { InsufficientCreditsModal } from '@app/ui-lib/components/InsufficientCreditsModal';
import { PurchaseCreditsModal } from 'features/Settings/PurchaseCreditsModal';
import { ChatSelectedTool } from '@app/domains/Chat/Chat.components/ChatSelectedTool';
import { MentionStaticPostContent } from '../MentionStaticPostPreview';
import { getMentionContent } from '../../Mention.utils/getMentionContent';

type MentionReplyChatProps = {
  /**
   * Particularly because we append a message immediately on mount,
   * fetching the token async here leads to a race condition where
   * the token is not available yet when the message is appended.
   * Prefer fetching the token in the parent component and passing it down.
   */
  token: string | null;
  activeProject: Project;
  characterLimit: number;
  selectedTools: ChatTool[];
  selectedModel: ChatModel;
  toggleTool: (tool: ChatTool) => void;
  selectedTone: TonePreset | CustomToneId;
  activeMention: Mention | EnrichedMention;

  onCreateCustomTone: () => void;
  onOpenCharacterLimit?: () => void;
  onOpenOneClickReply?: (replyText: string) => void;
  onToneSelect: (tone: TonePreset | CustomToneId) => void;
  onModelSelect: (model: ChatModel) => void;
};

export const MentionReplyChat = ({
  token,
  toggleTool,
  selectedTools,
  selectedModel,
  selectedTone,
  activeMention,
  activeProject,
  onToneSelect,
  onModelSelect,
  characterLimit,
  onCreateCustomTone,
  onOpenOneClickReply,
  onOpenCharacterLimit,
}: MentionReplyChatProps) => {
  const body = useMemo(() => {
    return {
      characterLimit,
      tone: selectedTone,
      model: selectedModel,
      tools: selectedTools,
      url: activeMention.url,
      keywordId: 'keywordId' in activeMention ? activeMention.keywordId : undefined,
    };
  }, [activeMention, characterLimit, selectedTone, selectedModel, selectedTools]);

  const queryClient = useQueryClient();

  const [
    insufficientCreditsModalOpen,
    { open: openInsufficientCreditsModal, close: closeInsufficientCreditsModal },
  ] = useDisclosure(false);
  const [
    purchaseCreditsModalOpen,
    { open: openPurchaseCreditsModal, close: closePurchaseCreditsModal },
  ] = useDisclosure(false);

  const invalidateCreditBalance = useCallback(() => {
    queryClient.invalidateQueries(getCreditBalanceQueryKey([activeProject.workspaceId]));
  }, [queryClient, activeProject.workspaceId]);

  const {
    input,
    status,
    messages,
    sendMessage,
    setMessages,
    handleSubmit,
    handleInputChange,
    scrollAreaViewportRef,
  } = useAIChat({
    api: '/api/ai/mention-chat',
    body,
    onFinish: invalidateCreditBalance,
    onError: (error) => {
      if (!(error instanceof Error)) return;

      try {
        const parsed = JSON.parse(error.message);
        if (parsed.message === INSUFFICIENT_CREDITS_FOR_AI_REPLY_ERROR) {
          openInsufficientCreditsModal();
        }
      } catch {
        // Not a JSON error, notification already shown by useAIChat
      }
    },
  });

  const { height: viewportHeight } = useViewportSize();

  /**
   * Auto-starts the reply generation when component mounts
   */
  const hasAutoSentMessage = useRef(false);
  useEffect(() => {
    if (hasAutoSentMessage.current) return;

    const id = nanoid();

    sendMessage({
      id,
      role: 'user',
      parts: [{ type: 'text', text: 'Please generate a reply for this post' }],
    });

    hasAutoSentMessage.current = true;
  }, []);

  const postCopyReply = async () => {
    try {
      if (!token) return;

      await fetch('/api/copied-reply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          platformUserId: undefined,
          contentLength: input.length,
          projectId: activeProject.id,
          platform: activeMention.platform,
          workspaceId: activeProject.workspaceId,
        }),
      });
    } catch (error) {
      console.error(error);
    }
  };

  const handleRegenerate = () => {
    const randomPrompt = REGENERATE_PROMPTS[Math.floor(Math.random() * REGENERATE_PROMPTS.length)];

    const id = nanoid();

    sendMessage({
      id,
      role: 'user',
      parts: [{ type: 'text', text: randomPrompt }],
    });
  };

  const handleUpdateMessageText = (messageId: string, nextText: string) => {
    setMessages((prev) =>
      prev.map((msg) => {
        if (msg.id !== messageId) return msg;
        return {
          ...msg,
          parts: msg.parts.map((part) => {
            if (part.type === 'text') {
              return { ...part, text: nextText };
            }
            return part;
          }),
        };
      })
    );
  };

  const isLoading = status === 'submitted';

  const scrollFadeContainerHeight = useMemo(() => {
    const minimumHeight = 300;
    /**
     * Viewport height - chat input height - title height and spacing
     */
    const estimate = viewportHeight - 250 - 80;
    return Math.max(estimate, minimumHeight);
  }, [viewportHeight]);

  const { contentHtml, content } = getMentionContent(activeMention);

  return (
    <Box>
      <Flex>
        <HoverCard withinPortal>
          <HoverCard.Target>
            <Title
              size="h5"
              order={2}
              sx={{
                cursor: 'pointer',
              }}
            >
              {activeMention.title ?? `${activeMention.text.slice(0, 50)}...`}
            </Title>
          </HoverCard.Target>
          <HoverCard.Dropdown
            sx={(t) => ({
              ...getNodeDropdownSharedStyles(t),
              maxWidth: '30vw',
            })}
          >
            <ScrollArea.Autosize mah={500}>
              <MentionStaticPostContent
                content={content}
                contentHtml={contentHtml}
                postUrl={activeMention.url}
              />
            </ScrollArea.Autosize>
          </HoverCard.Dropdown>
        </HoverCard>
      </Flex>

      <Space h="xl" />

      <ScrollFadeContainer
        mode={{ type: 'gradient', fadeHeight: 30 }}
        scrollAreaProps={{
          type: 'never',
          h: scrollFadeContainerHeight,
          viewportRef: scrollAreaViewportRef,
        }}
      >
        <TypographyStylesProvider>
          <Stack spacing="xl">
            {messages.map((msg, index) => (
              <ChatMessage
                key={msg.id}
                message={msg}
                onCopy={postCopyReply}
                isLast={index === messages.length - 1}
                onUpdateMessageText={handleUpdateMessageText}
                onOneClickReply={(replyText) => onOpenOneClickReply?.(replyText)}
                onRegenerate={msg.role === 'assistant' ? handleRegenerate : undefined}
                oneClickReplyEnabled={isSupportedOneClickPlatform(activeMention.platform)}
                isLoading={isLoading && msg.role === 'assistant' && index === messages.length - 1}
              />
            ))}

            {isLoading && <ChatLoading />}
          </Stack>
        </TypographyStylesProvider>
      </ScrollFadeContainer>

      <Space h="xl" />

      <ChatInput
        value={input}
        onChange={handleInputChange}
        onSubmit={handleSubmit}
        placeholder="How can I help?"
        disabled={isLoading}
        topContent={
          <Group spacing={6} noWrap>
            {selectedTools.map((tool) => (
              <ChatSelectedTool key={tool} tool={tool} onRemove={() => toggleTool(tool)} />
            ))}
          </Group>
        }
        bottomContent={
          <Group w="100%" noWrap spacing={6}>
            <ChatInputTools selectedTools={selectedTools} toggleTool={toggleTool} />
            <ChatModelSelector val={selectedModel} onChange={onModelSelect} />
            <ToneReplySelector
              projectId={activeProject.id}
              selectedTone={selectedTone}
              onToneSelect={onToneSelect}
              onCreateCustomTone={onCreateCustomTone}
            />
            <TranslucentButton compact size="sm" color="gray" onClick={onOpenCharacterLimit}>
              <GentleFade key={characterLimit}>
                <Text size="xs">{getReadableNumeralCount(characterLimit)}</Text>
              </GentleFade>
            </TranslucentButton>
          </Group>
        }
      />
      <Space h="xl" />

      <InsufficientCreditsModal
        opened={insufficientCreditsModalOpen}
        onClose={closeInsufficientCreditsModal}
        onPurchaseClick={() => {
          closeInsufficientCreditsModal();
          openPurchaseCreditsModal();
        }}
      />

      <PurchaseCreditsModal opened={purchaseCreditsModalOpen} onClose={closePurchaseCreditsModal} />
    </Box>
  );
};
