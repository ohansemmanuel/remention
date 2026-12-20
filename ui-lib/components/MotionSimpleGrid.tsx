import { SimpleGrid, SimpleGridProps } from '@mantine/core';
import { motion } from 'framer-motion';
import React from 'react';

export const MotionSimpleGrid = motion(
  React.forwardRef<HTMLDivElement, SimpleGridProps>((props, ref) => (
    <SimpleGrid {...props} ref={ref} />
  ))
);
