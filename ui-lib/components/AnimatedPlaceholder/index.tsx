import React from 'react';
import { createStyles } from '@mantine/core';
import { MotionText } from '../MotionText';

const useAnimatedPlaceholderStyles = createStyles((theme) => ({
  placeholderWrapper: {
    position: 'relative',
    flex: 1,
  },

  placeholderOverlay: {
    position: 'absolute',
    top: '50%',
    left: 16,
    transform: 'translateY(-50%)',
    pointerEvents: 'none',
    zIndex: 1,
    fontSize: 14,

    // Shimmer effect styles
    backgroundSize: '250% 100%, auto',
    backgroundClip: 'text',
    WebkitBackgroundClip: 'text',
    color: 'transparent',
    backgroundRepeat: 'no-repeat, padding-box',

    // CSS custom properties for shimmer
    '--base-color': theme.colorScheme === 'dark' ? '#71717a' : '#a1a1aa',
    '--base-gradient-color': theme.colorScheme === 'dark' ? '#ffffff' : '#000000',
    '--spread': '40px',

    // Dynamic background gradients
    '--bg': `linear-gradient(90deg, transparent calc(50% - var(--spread)), var(--base-gradient-color), transparent calc(50% + var(--spread)))`,

    backgroundImage: `var(--bg), linear-gradient(var(--base-color), var(--base-color))`,
  },
}));

type AnimatedPlaceholderProps = {
  text: string;
  show: boolean;
  duration?: number;
  children?: React.ReactNode;
};

export const AnimatedPlaceholder = ({
  text,
  show,
  duration = 2,
  children,
}: AnimatedPlaceholderProps) => {
  const { classes } = useAnimatedPlaceholderStyles();

  return (
    <div className={classes.placeholderWrapper}>
      {show && (
        <MotionText
          className={classes.placeholderOverlay}
          initial={{ backgroundPosition: '100% center' }}
          animate={{ backgroundPosition: '0% center' }}
          transition={{
            repeat: Number.POSITIVE_INFINITY,
            duration,
            ease: 'linear',
          }}
        >
          {text}
        </MotionText>
      )}
      {children}
    </div>
  );
};
