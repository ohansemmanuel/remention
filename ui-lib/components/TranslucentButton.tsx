import {
  CSSObject,
  ButtonProps,
  MantineTheme,
  DefaultMantineColor,
  createPolymorphicComponent,
} from '@mantine/core';
import React, { forwardRef } from 'react';
import { MotionButton } from './MotionButton';

type Props = ButtonProps & {
  color?: DefaultMantineColor;
  hoverColor?: DefaultMantineColor;
};

export const _Button = forwardRef<HTMLButtonElement, Props>(
  ({ children, color = 'pink', hoverColor = color, sx, ...props }, ref) => {
    return (
      <MotionButton
        {...props}
        ref={ref}
        sx={(t: MantineTheme): CSSObject => {
          const baseStyles: CSSObject = {
            border: 0,
            backgroundColor: t.fn.rgba(t.colors[color][6], 0.1),
            color: t.colors[color][5],
            ':hover': {
              color: t.colors[hoverColor][5],
              backgroundColor: t.fn.rgba(t.colors[hoverColor][6], 0.2),
            },
          };

          let additionalStyles: CSSObject = {};

          if (sx) {
            if (typeof sx === 'function') {
              const result = sx(t);
              if (result && typeof result === 'object' && !Array.isArray(result)) {
                additionalStyles = result as CSSObject;
              }
            } else if (typeof sx === 'object' && !Array.isArray(sx)) {
              additionalStyles = sx as CSSObject;
            }
          }

          return {
            ...baseStyles,
            ...additionalStyles,
          };
        }}
        whileTap={{
          scale: 0.9,
          y: 2,
        }}
        styles={(t) => ({
          leftIcon: {
            marginRight: 5,
          },
        })}
      >
        {children}
      </MotionButton>
    );
  }
);

export const TranslucentButton = createPolymorphicComponent<'button', Props>(_Button);
