import React from 'react';
import { UIMessage } from 'ai';
import { Text } from '@mantine/core';

export const TimeStamp = ({ role, timestamp }: { timestamp: string; role: UIMessage['role'] }) => {
  const isAI = role === 'assistant';

  return (
    <Text
      size="xs"
      color="dimmed"
      sx={{
        marginLeft: isAI ? '10px' : 0,
        marginRight: !isAI ? '10px' : 0,
        textAlign: isAI ? 'left' : 'right',
      }}
    >
      {timestamp}
    </Text>
  );
};
