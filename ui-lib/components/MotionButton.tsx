import React from 'react';
import { motion } from 'framer-motion';
import { Button, ButtonProps } from '@mantine/core';

export const MotionButton = motion(
  // eslint-disable-next-line no-spaced-func
  React.forwardRef<HTMLButtonElement, ButtonProps & { onClick?: (props: any) => any }>(
    (props, ref) => <Button {...props} ref={ref} />
  )
);
