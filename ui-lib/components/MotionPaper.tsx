import { Paper, PaperProps } from '@mantine/core';
import { motion } from 'framer-motion';
import React from 'react';

export const MotionPaper = motion(
  React.forwardRef<HTMLDivElement, PaperProps>((props, ref) => <Paper {...props} ref={ref} />)
);
