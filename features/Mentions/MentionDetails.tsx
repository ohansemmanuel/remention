import { Stack, Divider } from '@mantine/core';
import { useInputState } from '@mantine/hooks';

import { useUser } from 'next-firebase-auth';
import { useEffect, useRef, useState } from 'react';

import {
  Mention,
  EnrichedMention,
  MentionRelevance,
} from '@app/domains/Mention/Mention.types/Mention';
import { ChatModel } from '@app/domains/Chat/Chat.types/ChatModel';
import { Project } from '@app/domains/Project/Project.types/Project';
import { ChatTool } from '@app/domains/Chat/Chat.constants/chatInputTools';
import { ChatModelPopup } from '@app/domains/Chat/Chat.components/ChatModelPopup';
import { TonePreset } from '@app/domains/CustomTone/CustomTone.types/TonePreset';
import { CustomTone } from '@app/domains/CustomTone/CustomTone.types/CustomTone';
import { CustomToneId } from '@app/domains/CustomTone/CustomTone.types/CustomToneId';
import { ToolSelectorPopup } from '@app/domains/Chat/Chat.components/ToolSelectorPopup';
import { MentionReplyAgent } from '@app/domains/Mention/Mention.components/MentionReplyAgent';
import { MentionStaticPostPreview } from '@app/domains/Mention/Mention.components/MentionStaticPostPreview';
import { SupportedDirectPostingSocialIntegration } from '@app/domains/Social/Social.types/SocialProvider';

import { ToneSelector } from './ToneSelector';
import { OneClickReplyPopup } from './OneClickReplyPopup';
import { CharacterLimitPopup } from './CharacterLimitPopup';
import { ReplyInstruction } from './ReplyInstruction';

type Props = {
  activeKeyword: string;
  activeProject: Project;
  isMarkingAsRead?: boolean;
  characterLimit: number;
  selectedModel: ChatModel;
  selectedTools: ChatTool[];
  activeReplyInstruction: string | null;
  relevance: 'latest' | 'most relevant';
  ratings: MentionRelevance['rating'][];
  activeMention: Mention | EnrichedMention;
  selectedTone: TonePreset | CustomToneId;
  automaticReadMentionsEnabled: boolean;

  onResponse: () => void;
  onCreateCustomTone: () => void;
  onLabelMentionClick: () => void;
  onCloseParentDrawer?: () => void;
  onMarkAsRead?: (mention: Mention) => void;
  onEditCustomTone: (tone: CustomTone) => void;
  setCharacterLimit: (limit: number) => void;
  setSelectedModel: (model: ChatModel) => void;
  setSelectedTools: (tools: ChatTool[]) => void;
  onToneSelect: (tone: TonePreset | CustomToneId) => void;
  setActiveReplyInstruction: (instruction: string | null) => void;
};

export const MentionDetails = ({
  activeMention,
  activeProject,
  onResponse,
  selectedTone,
  onToneSelect,
  selectedModel,
  setSelectedModel,
  selectedTools,
  setSelectedTools,
  characterLimit,
  onEditCustomTone,
  setCharacterLimit,
  onCreateCustomTone,
  onLabelMentionClick,
  onCloseParentDrawer,
  activeReplyInstruction,
  setActiveReplyInstruction,
  automaticReadMentionsEnabled,

  onMarkAsRead = () => {},
}: Props) => {
  const user = useUser();

  const [isTonePopupOpen, setIsTonePopupOpen] = useState(false);
  const [isModelPopupOpen, setIsModelPopupOpen] = useState(false);
  const [isToolSelectorOpen, setIsToolSelectorOpen] = useState(false);
  const [isOneClickReplyPopupOpen, setIsOneClickReplyPopupOpen] = useState(false);
  const [isCharacterLimitPopupOpen, setCharacterLimitPopupOpen] = useState(false);
  const [isReplyInstructionsPopupOpen, setIsReplyInstructionsPopupOpen] = useState(false);

  const [reply, setReply] = useInputState('');

  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const getToken = async () => {
      const idToken = await user?.getIdToken();
      setToken(idToken || null);
    };

    getToken();
  }, [user]);

  const hasMarkedAsRead = useRef(false);
  useEffect(() => {
    if (hasMarkedAsRead.current) return;

    if (!activeMention.isRead && automaticReadMentionsEnabled) {
      onMarkAsRead(activeMention);
      hasMarkedAsRead.current = true;
    }
  }, [activeMention.isRead, automaticReadMentionsEnabled, onMarkAsRead]);

  const resetOpenPopups = () => {
    if (isTonePopupOpen) {
      setIsTonePopupOpen(false);
    }

    if (isModelPopupOpen) {
      setIsModelPopupOpen(false);
    }

    if (isCharacterLimitPopupOpen) {
      setCharacterLimitPopupOpen(false);
    }

    if (isReplyInstructionsPopupOpen) {
      setIsReplyInstructionsPopupOpen(false);
    }

    if (isToolSelectorOpen) {
      setIsToolSelectorOpen(false);
    }

    if (isOneClickReplyPopupOpen) {
      setIsOneClickReplyPopupOpen(false);
    }
  };

  const toggleTool = (tool: ChatTool) => {
    if (selectedTools.includes(tool)) {
      setSelectedTools(selectedTools.filter((t) => t !== tool));
    } else {
      setSelectedTools([...selectedTools, tool]);
    }
  };

  /**
   * Hide CRISP chat bubble when component mounts, restore on unmount
   */
  useEffect(() => {
    if (typeof window !== 'undefined' && window.$crisp) {
      window.$crisp.push(['do', 'chat:hide']);
    }

    return () => {
      if (typeof window !== 'undefined' && window.$crisp) {
        window.$crisp.push(['do', 'chat:show']);
      }
    };
  }, []);

  return (
    <Stack spacing="md" mt="xs">
      <MentionStaticPostPreview mention={activeMention} onLabelMentionClick={onLabelMentionClick} />

      <Divider my="md" opacity={0.1} />

      <MentionReplyAgent
        token={token}
        toggleTool={toggleTool}
        onChatStarted={onResponse}
        selectedTone={selectedTone}
        onToneSelect={onToneSelect}
        selectedTools={selectedTools}
        selectedModel={selectedModel}
        activeProject={activeProject}
        activeMention={activeMention}
        onModelSelect={setSelectedModel}
        characterLimit={characterLimit}
        resetOpenPopups={resetOpenPopups}
        onCreateCustomTone={onCreateCustomTone}
        onCloseParentDrawer={onCloseParentDrawer}
        onOpenToneSelector={() => setIsTonePopupOpen(true)}
        onOpenModelSelector={() => setIsModelPopupOpen(true)}
        onOpenToolSelector={() => setIsToolSelectorOpen(true)}
        onOpenOneClickReply={(replyText) => {
          setReply(replyText);
          setIsOneClickReplyPopupOpen(true);
        }}
        onOpenCharacterLimit={() => setCharacterLimitPopupOpen(true)}
        onOpenReplyInstructions={() => setIsReplyInstructionsPopupOpen(true)}
      />

      <ToneSelector
        isOpen={isTonePopupOpen}
        onClose={() => setIsTonePopupOpen(false)}
        selectedTone={selectedTone}
        onToneSelect={onToneSelect}
        onCreateCustomTone={onCreateCustomTone}
        projectId={activeProject.id}
        onEditCustomTone={onEditCustomTone}
      />

      <ChatModelPopup
        isOpen={isModelPopupOpen}
        selectedModel={selectedModel}
        onModelSelect={setSelectedModel}
        onClose={() => setIsModelPopupOpen(false)}
      />

      <CharacterLimitPopup
        limit={characterLimit}
        isOpen={isCharacterLimitPopupOpen}
        platform={activeMention.platform}
        onLimitSelect={setCharacterLimit}
        onClose={() => setCharacterLimitPopupOpen(false)}
      />

      <OneClickReplyPopup
        reply={reply}
        activeProject={activeProject}
        activeMention={activeMention}
        isOpen={isOneClickReplyPopupOpen}
        onClose={() => setIsOneClickReplyPopupOpen(false)}
        platform={activeMention.platform as SupportedDirectPostingSocialIntegration}
      />

      <ReplyInstruction
        projectId={activeProject.id}
        onUpdate={setActiveReplyInstruction}
        isOpen={isReplyInstructionsPopupOpen}
        onClose={() => setIsReplyInstructionsPopupOpen(false)}
        currentReplyInstruction={activeReplyInstruction}
      />

      <ToolSelectorPopup
        toggleTool={toggleTool}
        isOpen={isToolSelectorOpen}
        selectedTools={selectedTools}
        onClose={() => setIsToolSelectorOpen(false)}
      />
    </Stack>
  );
};
