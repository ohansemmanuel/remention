import React from 'react';
import { Space } from '@mantine/core';
import { IconBrain } from '@tabler/icons-react';

import { Item } from '@app/ui-lib/components/Item';
import { Popup } from '@app/ui-lib/components/Popup';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';

import { ChatModel } from '../Chat.types/ChatModel';

const getModelLabel = (model: ChatModel) => {
  switch (model) {
    case 'min':
      return 'Min';

    case 'medium':
      return 'Medium';

    case 'max':
      return 'Max';
  }
};

const MODEL_OPTIONS: { model: ChatModel; description: string }[] = [
  {
    model: 'min',
    description: 'Fastest model for quick replies',
  },
  {
    model: 'medium',
    description: 'Balanced model for most use cases',
  },
  {
    model: 'max',
    description: 'State of the art thinking model',
  },
];

type ChatModelPopupProps = {
  isOpen: boolean;
  selectedModel: ChatModel;

  onClose: () => void;
  onModelSelect: (model: ChatModel) => void;
};

export const ChatModelPopup = ({
  isOpen,
  onClose,
  selectedModel,
  onModelSelect,
}: ChatModelPopupProps) => (
  <Popup isOpen={isOpen} onClose={onClose} size="md">
    <Popup.Header>Select Intelligence</Popup.Header>
    <Popup.Description>Choose the AI model for generating your replies</Popup.Description>

    <Space h="md" />

    <ItemGroup>
      {MODEL_OPTIONS.map((option, index) => (
        <Item
          key={option.model}
          variant="checkbox"
          checked={selectedModel === option.model}
          onClick={() => {
            onModelSelect(option.model);
            onClose();
          }}
        >
          <Item.Avatar>
            <IconBrain size={Math.max(8 * (index + 1), 14)} />
          </Item.Avatar>
          <Item.Content>
            <Item.Title>{getModelLabel(option.model)}</Item.Title>
            <Item.Description>{option.description}</Item.Description>
          </Item.Content>
        </Item>
      ))}
    </ItemGroup>

    <Space h="xl" />
  </Popup>
);
