import { forwardRef } from 'react';
import { Textarea as BaseTextarea, CSSObject, TextareaProps } from '@mantine/core';

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaProps & { transparent?: boolean; inputProps?: CSSObject }
>(({ transparent = true, inputProps, ...restProps }, ref) => (
  <BaseTextarea
    ref={ref}
    {...restProps}
    styles={(t) => ({
      input: {
        ...(transparent && {
          background: 'transparent',
        }),
        border: `1px solid ${t.colors.gray[9]}`,
        ...inputProps,
      },
      label: {
        paddingBottom: '5px',
        opacity: 0.7,
      },
    })}
  />
));
