import React from 'react';
import { motion } from 'framer-motion';
import { Box, BoxProps } from '@mantine/core';

export const MotionBox = motion(
  // eslint-disable-next-line no-spaced-func
  React.forwardRef<HTMLDivElement, BoxProps & { onClick?: (props: any) => any }>((props, ref) => (
    <Box {...props} ref={ref} />
  ))
);
