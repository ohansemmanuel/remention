import React from 'react';
import { motion } from 'framer-motion';
import { UnstyledButton, UnstyledButtonProps } from '@mantine/core';

export const MotionUnstyledButton = motion(
  // eslint-disable-next-line no-spaced-func
  React.forwardRef<
    HTMLButtonElement,
    UnstyledButtonProps & {
      onClick?: () => void;
    }
  >((props, ref) => <UnstyledButton {...props} ref={ref} />)
);
