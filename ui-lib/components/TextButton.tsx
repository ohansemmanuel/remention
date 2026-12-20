import { Button, ButtonProps } from '@mantine/core';
import React, { forwardRef, ReactNode } from 'react';

type Props = {
  children: ReactNode;
  onClick: React.MouseEventHandler<HTMLButtonElement>;
} & ButtonProps;

export const TextButton = forwardRef<HTMLButtonElement, Props>(
  ({ children, ...restProps }, ref) => {
    const { sx, ...rest } = restProps;

    return (
      <Button
        size="sm"
        ref={ref}
        variant="outline"
        {...rest}
        sx={{
          ...sx,
          borderColor: 'transparent',
          ':hover': {
            background: 'transparent',
            opacity: 0.8,
          },
        }}
      >
        {children}
      </Button>
    );
  }
);
