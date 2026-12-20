import { Box, createStyles, keyframes } from '@mantine/core';
import { PropsWithChildren } from 'react';

const rotate = keyframes({
  from: {
    transform: 'translate(-50%, -50%) scale(1.4) rotate(0turn)',
  },
  to: {
    transform: 'translate(-50%, -50%) scale(1.4) rotate(1turn)',
  },
});

const useStyles = createStyles(() => ({
  animatedBorderContainer: {
    animation: `${rotate} 4s linear infinite`,
  },
}));

// BUGGY: This component is not working as expected. To be improved.
export const MovingBorderBox = ({ color, children }: PropsWithChildren<{ color: string }>) => {
  const { classes } = useStyles();

  return (
    <Box pos="relative">
      {/* Simulate ::before content */}
      <Box
        className={classes.animatedBorderContainer}
        sx={{
          top: '50%',
          left: '50%',
          width: '100%',
          aspectRatio: '1',
          position: 'absolute',
          transform: 'translate(-50%, -50%)',
          background: `conic-gradient(transparent 270deg, ${color}, transparent)`,
        }}
      />

      <Box
        p="lg"
        pos="relative"
        sx={{
          zIndex: 2,
          width: '100%',
          height: '100%',
          background: 'transparent',
        }}
      >
        {children}
      </Box>

      {/* Simulate ::after content */}
      <Box
        sx={{
          inset: '3px',
          content: '',
          position: 'absolute',
          background: 'inherit',
          borderRadius: 'inherit',
          height: 'calc(100% - 2 * 3px)',
          width: 'calc(100% - 2 * 3px)',
        }}
      />
    </Box>
  );
};
