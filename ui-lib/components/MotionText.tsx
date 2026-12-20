import React from 'react';
import { motion } from 'framer-motion';
import { Text, TextProps } from '@mantine/core';

export const MotionText = motion(
  // eslint-disable-next-line no-spaced-func
  React.forwardRef<HTMLDivElement, TextProps & { onClick?: (props: any) => any }>((props, ref) => (
    <Text {...props} ref={ref} />
  ))
);
