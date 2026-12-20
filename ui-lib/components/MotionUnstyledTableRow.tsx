import React from 'react';
import { motion } from 'framer-motion';
import { UnstyledButton, UnstyledButtonProps } from '@mantine/core';

export const MotionUnstyledTableRow = motion(
  // eslint-disable-next-line no-spaced-func
  React.forwardRef<
    HTMLTableRowElement,
    UnstyledButtonProps & {
      component: 'tr';
      onClick: () => void;
    }
  >((props, ref) => <UnstyledButton {...props} ref={ref} />)
);
