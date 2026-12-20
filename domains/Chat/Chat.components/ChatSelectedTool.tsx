import React from 'react';
import { useMantineTheme } from '@mantine/core';
import { IconBook2, IconWorld } from '@tabler/icons-react';

import { assertNever } from '@app/utils/assertNever';
import { ChatTool } from '@app/domains/Chat/Chat.constants/chatInputTools';

import { ToggleSelectedTool } from './ToggleSelectedTool';

type ChatSelectedToolProps = {
  tool: ChatTool;
  onRemove: () => void;
};

export const ChatSelectedTool = ({ tool, onRemove }: ChatSelectedToolProps) => {
  const theme = useMantineTheme();

  switch (tool) {
    case 'web_search':
      return (
        <ToggleSelectedTool
          color="blue"
          label="Search"
          onRemove={onRemove}
          icon={<IconWorld size={18} color={theme.colors.blue[6]} />}
        />
      );

    case 'sources':
      return (
        <ToggleSelectedTool
          color="green"
          label="Sources"
          onRemove={onRemove}
          icon={<IconBook2 size={20} color={theme.colors.green[6]} />}
        />
      );

    default:
      return assertNever(tool);
  }
};
