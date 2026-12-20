import React, { PropsWithChildren } from 'react';
import { BoxProps } from '@mantine/core';

import { MotionBox } from './MotionBox';

export const FadeIn = ({
  children,
  delay = 0.2,
  ...restProps
}: PropsWithChildren<BoxProps & { delay?: number }>) => (
  <MotionBox
    {...restProps}
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{
      delay,
    }}
  >
    {children}
  </MotionBox>
);
