import React, { useState } from 'react';
import { Box, BoxProps, CSSObject, TextareaProps as MantineTextareaProps } from '@mantine/core';

import { Textarea } from '../TextArea';

type BottomPaddedTextAreaProps = {
  bottomContent?: React.ReactNode;
  paddingBottom?: number;
  containerProps?: BoxProps;
} & Omit<MantineTextareaProps, 'inputProps'> & {
    inputProps?: CSSObject;
  };

export const BottomPaddedTextArea = ({
  inputProps,
  bottomContent,
  containerProps,
  paddingBottom = 40,
  ...textareaProps
}: BottomPaddedTextAreaProps) => {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <Box
      sx={(theme) => ({
        position: 'relative',
        boxShadow: 'none',
        transition: 'all 100ms ease',
        borderRadius: theme.radius.xl,
        border: isFocused
          ? `1px solid ${theme.colors.pink[9]}`
          : `1px solid ${theme.colors.gray[9]}`,
      })}
      {...containerProps}
    >
      <Textarea
        {...textareaProps}
        onFocus={(e) => {
          setIsFocused(true);
          textareaProps.onFocus?.(e);
        }}
        onBlur={(e) => {
          setIsFocused(false);
          textareaProps.onBlur?.(e);
        }}
        inputProps={{
          paddingBottom: `${paddingBottom}px`,
          border: 'none',
          background: 'transparent',
          '&:focus': {
            border: 'none',
            boxShadow: 'none',
          },
          ...inputProps,
        }}
        transparent
      />

      {bottomContent && (
        <Box px={2} py="xs" sx={{ pointerEvents: 'all' }}>
          {bottomContent}
        </Box>
      )}
    </Box>
  );
};

BottomPaddedTextArea.displayName = 'BottomPaddedTextArea';
