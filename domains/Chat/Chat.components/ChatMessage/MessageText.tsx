import React from 'react';
import { Box, Text } from '@mantine/core';
import { ChatTextMessage } from '../../Chat.types/ChatMessage';

export const MessageText = ({ role, text }: ChatTextMessage) => (
  <Box
    px="md"
    py="xs"
    sx={(t) => ({
      borderRadius: t.radius.xl,
      background: role === 'assistant' ? 'transparent' : t.colors.dark[7],
    })}
  >
    <Text size="md" style={{ whiteSpace: 'pre-wrap' }}>
      {text}
    </Text>
  </Box>
);
