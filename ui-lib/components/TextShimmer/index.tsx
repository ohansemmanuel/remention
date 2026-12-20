import React, { useMemo } from 'react';
import { createStyles, TextProps } from '@mantine/core';
import { MotionText } from '../MotionText';

type TextShimmerProps = TextProps & {
  children: string;
  duration?: number;
  spread?: number;
};

const useStyles = createStyles((theme, { dynamicSpread }: { dynamicSpread: number }) => ({
  shimmer: {
    position: 'relative',
    display: 'inline-block',
    backgroundSize: '250% 100%, auto',
    backgroundClip: 'text',
    WebkitBackgroundClip: 'text',
    color: 'transparent',
    backgroundRepeat: 'no-repeat, padding-box',

    // CSS custom properties for light mode
    '--base-color': theme.colorScheme === 'dark' ? '#71717a' : '#a1a1aa',
    '--base-gradient-color': theme.colorScheme === 'dark' ? '#ffffff' : '#000000',
    '--spread': `${dynamicSpread}px`,

    // Dynamic background gradients
    '--bg': `linear-gradient(90deg, transparent calc(50% - var(--spread)), var(--base-gradient-color), transparent calc(50% + var(--spread)))`,

    backgroundImage: `var(--bg), linear-gradient(var(--base-color), var(--base-color))`,
  },
}));

export function TextShimmer({
  children,
  className,
  duration = 2,
  spread = 2,
  ...textProps
}: TextShimmerProps) {
  const dynamicSpread = useMemo(() => children.length * spread, [children, spread]);

  const { classes, cx } = useStyles({ dynamicSpread });

  return (
    <MotionText
      {...textProps}
      className={cx(classes.shimmer, className)}
      initial={{ backgroundPosition: '100% center' }}
      animate={{ backgroundPosition: '0% center' }}
      transition={{
        repeat: Number.POSITIVE_INFINITY,
        duration,
        ease: 'linear',
      }}
    >
      {children}
    </MotionText>
  );
}
