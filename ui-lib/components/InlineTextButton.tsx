import { ButtonProps, Text } from '@mantine/core';
import React, { ReactNode } from 'react';

export const InlineTextButton = ({
  children,
  ...restProps
}: { children: ReactNode; onClick: () => unknown } & ButtonProps) => {
  const { sx, ...rest } = restProps;

  return (
    <Text
      size="sm"
      fw={700}
      component="button"
      color="green"
      {...rest}
      sx={{
        ...sx,
        cursor: 'pointer',
        background: 'transparent',
        borderColor: 'transparent',
        ':hover': {
          background: 'transparent',
          opacity: 0.8,
        },
      }}
    >
      {children}
    </Text>
  );
};
