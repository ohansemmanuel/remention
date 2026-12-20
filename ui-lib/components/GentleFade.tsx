import React, { PropsWithChildren } from 'react';
import { BoxProps } from '@mantine/core';

import { MotionBox } from './MotionBox';

export const GentleFade = ({
  children,
  ...restProps
}: PropsWithChildren<BoxProps & { delay?: number }>) => (
  <MotionBox
    {...restProps}
    initial={{ scale: 0.95, opacity: 0 }}
    animate={{ scale: 1, opacity: 1 }}
    exit={{ scale: 0.95, opacity: 0 }}
    transition={{
      delay: restProps.delay ?? 0,
    }}
  >
    {children}
  </MotionBox>
);
