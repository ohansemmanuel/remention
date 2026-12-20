import React from 'react';
import { motion } from 'framer-motion';
import { Group, GroupProps } from '@mantine/core';

export const MotionGroup = motion(
  React.forwardRef<HTMLDivElement, GroupProps>((props, ref) => <Group {...props} ref={ref} />)
);
