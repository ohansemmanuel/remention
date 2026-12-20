import React from 'react';
import { IconRefresh } from '@tabler/icons-react';
import { ActionIcon, Tooltip, useMantineTheme } from '@mantine/core';

import { MotionBox } from '@app/ui-lib/components/MotionBox';

type RegenerateActionProps = {
  onRegenerate?: () => void;
  isLoading?: boolean;
  isActive?: boolean;
};

export const RegenerateAction = ({ onRegenerate, isLoading, isActive }: RegenerateActionProps) => {
  const theme = useMantineTheme();

  return (
    <Tooltip label="Regenerate" position="top" color="dark.9">
      <MotionBox
        initial={false}
        whileHover={{ rotate: -180 }}
        style={{ position: 'relative' }}
        whileTap={{ scale: 0.9, rotate: 180 }}
      >
        <ActionIcon
          radius="xl"
          variant="subtle"
          loading={isLoading}
          onClick={() => onRegenerate?.()}
        >
          <MotionBox
            animate={isLoading ? { rotate: 360 } : { rotate: 0 }}
            transition={
              isLoading ? { duration: 1, repeat: Infinity, ease: 'linear' } : { duration: 0.2 }
            }
          >
            <IconRefresh size={18} color={isActive ? theme.colors.pink[5] : theme.colors.gray[5]} />
          </MotionBox>
        </ActionIcon>
      </MotionBox>
    </Tooltip>
  );
};
