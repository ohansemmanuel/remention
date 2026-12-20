import React, { PropsWithChildren } from 'react';
import { BoxProps } from '@mantine/core';
import { MotionProps } from 'framer-motion';

import { MotionBox } from './MotionBox';

export const FadeInView = ({
  children,
  ...restProps
}: PropsWithChildren<BoxProps & MotionProps>) => (
  <MotionBox
    {...restProps}
    initial={{ opacity: 0 }}
    whileInView={{
      opacity: 1,
    }}
    transition={{
      delay: 0.2,
    }}
  >
    {children}
  </MotionBox>
);
