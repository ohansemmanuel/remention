import React from 'react';
import { motion } from 'framer-motion';
import { List, ListProps, ListItemProps } from '@mantine/core';

export const MotionList = motion(
  // eslint-disable-next-line no-spaced-func
  React.forwardRef<HTMLOListElement, ListProps & { onClick?: (props: any) => any }>(
    (props, ref) => <List {...props} ref={ref} />
  )
);

export const MotionListItem = motion(
  // eslint-disable-next-line no-spaced-func
  React.forwardRef<HTMLLIElement, ListItemProps & { onClick?: (props: any) => any }>(
    (props, ref) => <List.Item {...props} ref={ref} />
  )
);
