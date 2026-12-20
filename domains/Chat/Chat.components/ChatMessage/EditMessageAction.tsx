import React from 'react';
import { IconPencil } from '@tabler/icons-react';
import { ActionIcon, Tooltip, useMantineTheme } from '@mantine/core';
import { MotionBox } from '@app/ui-lib/components/MotionBox';

type EditMessageActionProps = {
  isActive?: boolean;
  isLoading?: boolean;
  onClick?: () => void;
};

export const EditMessageAction = ({ isActive, isLoading, onClick }: EditMessageActionProps) => {
  const theme = useMantineTheme();

  return (
    <Tooltip label="Edit" position="top" color="dark.9">
      <MotionBox
        whileHover={{ rotate: [0, -10, 10, -5, 5, 0] }}
        transition={{ duration: 0.5, ease: 'easeInOut' }}
      >
        <ActionIcon onClick={onClick} radius="xl" variant="subtle" loading={isLoading}>
          <IconPencil size={18} color={isActive ? theme.colors.pink[5] : theme.colors.gray[5]} />
        </ActionIcon>
      </MotionBox>
    </Tooltip>
  );
};
