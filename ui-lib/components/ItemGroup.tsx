import { Text, rem } from '@mantine/core';
import { AnimatePresence } from 'framer-motion';
import React, { PropsWithChildren } from 'react';
import { LIST_VARIANT } from '@app/constants/motion';

import { MotionBox } from './MotionBox';

export const ItemGroup = (props: PropsWithChildren<{ title?: string }>) => (
  <MotionBox
    sx={{
      display: 'flex',
      flexDirection: 'column',
      gap: rem(5),
    }}
    initial="hidden"
    animate="visible"
    variants={LIST_VARIANT.parent}
  >
    {props.title && (
      <Text mb="xs" size="sm" fw={500} color="dimmed">
        {props.title}
      </Text>
    )}

    <AnimatePresence>
      {React.Children.map(props.children, (child) =>
        React.isValidElement(child)
          ? React.cloneElement(child, {
              // @ts-expect-error variants is only available on Motion components
              variants: LIST_VARIANT.child,
            })
          : child
      )}
    </AnimatePresence>
  </MotionBox>
);
