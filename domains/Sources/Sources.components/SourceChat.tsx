import { useCallback } from 'react';
import { useQueryClient } from 'react-query';

import { Project } from '@app/domains/Project/Project.types/Project';
import { ChatInterface } from '@app/domains/Chat/Chat.components/ChatInterface';
import { getCreditBalanceQueryKey } from '@app/domains/Credits/Credits.api/getCreditBalance';

import { Source } from '../Sources.types/Source';

type SourceChatProps = {
  isOpen: boolean;
  source: Source;
  activeProject: Project;
  onClose: () => void;
};

export const SourceChat = ({ isOpen, source, activeProject, onClose }: SourceChatProps) => {
  const queryClient = useQueryClient();

  const invalidateCreditBalance = useCallback(() => {
    queryClient.invalidateQueries(getCreditBalanceQueryKey([source.workspaceId]));
  }, [queryClient, source.workspaceId]);

  const chatConfig = {
    api: `/api/workspaces/${source.workspaceId}/sources/${source.id}/chat`,
    body: {
      sourceId: source.id,
      workspaceId: source.workspaceId,
      projectId: activeProject.id,
      sourceTitle: source.data.title,
    },
    onFinish: invalidateCreditBalance,
    initialMessages: [
      {
        id: '1',
        role: 'assistant' as const,
        parts: [
          {
            type: 'text',
            text: `Hi! I'm here to help you explore "${source.data.title}". Ask me anything about this source and I'll search through its content to find relevant information`,
          } as const,
        ],
      },
    ],
  };

  return (
    <ChatInterface
      isOpen={isOpen}
      onClose={onClose}
      chatConfig={chatConfig}
      uiConfig={{
        title: source.data.title,
        placeholder: `Ask me about "${source.data.title}"...`,
        loadingText: 'Searching source content',
      }}
    />
  );
};
