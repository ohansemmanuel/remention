import React from 'react';
import { motion } from 'framer-motion';
import { Stack, StackProps } from '@mantine/core';

export const MotionStack = motion(
  React.forwardRef<HTMLDivElement, StackProps>((props, ref) => <Stack {...props} ref={ref} />)
);
