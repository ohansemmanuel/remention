import React from 'react';
import { AnimatePresence } from 'framer-motion';
import { IconCheck, IconCopy } from '@tabler/icons-react';
import { ActionIcon, CopyButton, useMantineTheme } from '@mantine/core';

import { MotionBox } from '@app/ui-lib/components/MotionBox';

type CopyActionProps = { text: string; onCopy?: () => void; isActive?: boolean };

export const CopyAction = ({ text, onCopy, isActive }: CopyActionProps) => {
  const theme = useMantineTheme();

  return (
    <CopyButton value={text} timeout={1000}>
      {({ copied, copy }) => (
        <MotionBox
          initial={false}
          whileHover={{ scale: 1.06 }}
          style={{ position: 'relative' }}
          whileTap={{ scale: 0.9, rotate: -2 }}
        >
          <ActionIcon
            onClick={() => {
              copy();
              onCopy?.();
            }}
            radius="xl"
            variant="subtle"
          >
            <AnimatePresence initial={false} mode="wait">
              {copied ? (
                <MotionBox
                  key="check"
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  exit={{ scale: 0.6, rotate: 20, opacity: 0 }}
                  initial={{ scale: 0.6, rotate: -20, opacity: 0 }}
                >
                  <IconCheck
                    size={18}
                    color={isActive ? theme.colors.pink[5] : theme.colors.gray[5]}
                  />
                </MotionBox>
              ) : (
                <MotionBox
                  key="copy"
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0 }}
                >
                  <IconCopy
                    size={18}
                    color={isActive ? theme.colors.pink[5] : theme.colors.gray[5]}
                  />
                </MotionBox>
              )}
            </AnimatePresence>
          </ActionIcon>
        </MotionBox>
      )}
    </CopyButton>
  );
};
