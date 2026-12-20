import React from 'react';
import { Group } from '@mantine/core';

import { CopyAction } from './CopyAction';
import { RegenerateAction } from './RegenerateAction';
import { EditMessageAction } from './EditMessageAction';
import { OneClickReplyAction } from './OneClickReplyAction';

type Props = {
  id: string;
  text: string;
  isLoading?: boolean;
  isActive?: boolean;
  oneClickReplyEnabled: boolean;

  onCopy?: () => void;
  onRegenerate?: () => void;
  onEdit?: (messageId: string) => void;
  onOneClickReply?: (replyText: string) => void;
};

export const MessageActions = ({
  id,
  text,
  onCopy,
  onEdit,
  isActive,
  isLoading,
  onRegenerate,
  onOneClickReply,
  oneClickReplyEnabled,
}: Props) => {
  return (
    <Group spacing={4} ml={40} w="90%">
      <CopyAction text={text} onCopy={onCopy} isActive={isActive} />

      <RegenerateAction onRegenerate={onRegenerate} isLoading={isLoading} isActive={isActive} />

      <EditMessageAction isActive={isActive} isLoading={isLoading} onClick={() => onEdit?.(id)} />

      <OneClickReplyAction
        isActive={isActive}
        isLoading={isLoading}
        supported={oneClickReplyEnabled}
        onOneClickReply={() => onOneClickReply?.(text)}
      />
    </Group>
  );
};
