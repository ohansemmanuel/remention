import React from 'react';
import { Menu, rem, Text } from '@mantine/core';
import { IconBrain, IconCheck } from '@tabler/icons-react';

import { GentleFade } from '@app/ui-lib/components/GentleFade';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';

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

export const ChatModelSelector = ({
  val,
  onChange,
}: {
  val: ChatModel;
  onChange: (model: ChatModel) => void;
}) => {
  const handleChange = (model: ChatModel) => {
    onChange?.(model);
  };

  return (
    <Menu
      withinPortal
      transitionProps={{
        transition: 'pop-bottom-left',
      }}
    >
      <Menu.Target>
        <TranslucentButton compact px={10} color="gray" leftIcon={<IconBrain size={16} />}>
          <GentleFade key={val}>
            <Text>{getModelLabel(val)}</Text>
          </GentleFade>
        </TranslucentButton>
      </Menu.Target>

      <Menu.Dropdown
        sx={(t) => ({
          minWidth: rem(300),
          boxShadow: t.shadows.xl,
          background: t.colors.dark[8],
          border: `2px solid ${t.colors.dark[7]}`,
        })}
      >
        {MODEL_OPTIONS.map((option, index) => (
          <Menu.Item
            {...(index !== 0 && {
              my: 'xs',
            })}
            key={option.model}
            onClick={() => handleChange(option.model)}
            icon={<IconBrain size={Math.max(8 * (index + 1), 14)} />}
            {...(val === option.model && {
              rightSection: <IconCheck size={16} stroke={3} color="white" />,
            })}
            sx={(t) => ({
              backgroundColor: val === option.model ? t.colors.dark[7] : undefined,
            })}
          >
            <Text size="sm" fw={500}>
              {getModelLabel(option.model)}
            </Text>
            <Text size={13} color="dimmed">
              {option.description}
            </Text>
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
};
