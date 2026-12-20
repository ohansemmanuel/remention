import React, { ReactNode } from 'react';

import { MotionBox } from '../MotionBox';

export const ContentLayoutRoot = ({
  children,
  flush = false,
  allowBottomLayoutMessage = false,
}: {
  children: ReactNode;
  flush?: boolean;
  allowBottomLayoutMessage?: boolean;
}) => (
  <MotionBox
    key="logged_in"
    sx={(t) => ({
      overflowY: 'auto',
      marginLeft: 'auto',
      marginRight: 'auto',
      position: 'relative',
      boxShadow: t.shadows.lg,
      borderRadius: t.radius.lg,
      background: t.colors.dark[9],
      padding: flush ? 0 : t.spacing.xl,
      scrollbarColor: `${t.colors.dark[4]} transparent`,
      height: `calc(100vh - var(--mantine-header-height, 60px) - ${
        allowBottomLayoutMessage ? 100 : 18
      }px)`,
    })}
    animate={{ scale: 1, opacity: 1 }}
    exit={{ scale: 0.9, opacity: 0 }}
    initial={{ scale: 0.9, opacity: 0 }}
    transition={{
      duration: 0.3,
    }}
  >
    {children}
  </MotionBox>
);
