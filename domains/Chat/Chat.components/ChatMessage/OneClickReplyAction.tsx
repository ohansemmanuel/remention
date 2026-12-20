import React from 'react';
import { IconSend } from '@tabler/icons-react';
import { ActionIcon, Tooltip, useMantineTheme } from '@mantine/core';

import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';

type OnClickReplyActionProps = {
  supported: boolean;
  isLoading?: boolean;
  onOneClickReply?: () => void;
  isActive?: boolean;
};

export const OneClickReplyAction = ({
  isLoading,
  isActive,
  supported,
  onOneClickReply,
}: OnClickReplyActionProps) => {
  const theme = useMantineTheme();

  if (!supported) {
    return (
      <Tooltip
        maw={300}
        multiline
        position="top"
        color="dark.9"
        label="Direct posting not supported for this platform. Please bear with us while we work to support this soon"
      >
        <ActionIcon
          radius="xl"
          variant="subtle"
          sx={{
            opacity: 0.3,
            border: 'none',
            backgroundColor: 'transparent !important',
          }}
        >
          <IconSend size={16} color={theme.colors.gray[5]} />
        </ActionIcon>
      </Tooltip>
    );
  }

  return (
    <TranslucentButton
      compact
      loading={isLoading}
      color={isActive ? 'pink' : 'gray'}
      onClick={() => onOneClickReply?.()}
      leftIcon={
        <IconSend size={16} color={isActive ? theme.colors.pink[5] : theme.colors.gray[5]} />
      }
      sx={{
        background: 'transparent !important',
      }}
    >
      Post reply
    </TranslucentButton>
  );
};
