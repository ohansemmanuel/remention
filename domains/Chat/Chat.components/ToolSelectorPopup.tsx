import React from 'react';
import { Button, Space } from '@mantine/core';

import { Item } from '@app/ui-lib/components/Item';
import { Popup } from '@app/ui-lib/components/Popup';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';

import { CHAT_TOOLS_CONFIG, ChatTool } from '../Chat.constants/chatInputTools';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  selectedTools: ChatTool[];
  toggleTool: (tool: ChatTool) => void;
};
export const ToolSelectorPopup = ({ isOpen, onClose, selectedTools, toggleTool }: Props) => {
  return (
    <Popup size="md" isOpen={isOpen} onClose={onClose}>
      <Popup.Header>Select Tools</Popup.Header>
      <Popup.Description>
        Choose which tools Remention can use when crafting your reply
      </Popup.Description>

      <ItemGroup>
        {CHAT_TOOLS_CONFIG.map((tool) => {
          const isSelected = selectedTools.includes(tool.id);

          return (
            <Item
              key={tool.id}
              variant="checkbox"
              checked={isSelected}
              onClick={() => toggleTool(tool.id)}
            >
              <Item.Avatar>{tool.icon}</Item.Avatar>
              <Item.Content>
                <Item.Title>{tool.label}</Item.Title>
                <Item.Description>{tool.description}</Item.Description>
              </Item.Content>
            </Item>
          );
        })}
      </ItemGroup>

      <Space h="xl" />

      <Button fullWidth onClick={onClose} my="xl">
        Done
      </Button>
    </Popup>
  );
};
