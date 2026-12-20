import { createStyles, keyframes } from '@mantine/core';

const shimmer = keyframes({
  '0%': { backgroundPosition: '100% 0' },
  '100%': { backgroundPosition: '-100% 0' },
});

export const useShimmerText = () => {
  const result = createStyles((t) => ({
    shimmerText: {
      display: 'inline-block',
      backgroundImage:
        'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(255,255,255,0.8) 50%, rgba(0,0,0,0) 100%)',

      backgroundSize: '200% 100%',
      backgroundRepeat: 'no-repeat',
      backgroundClip: 'text',

      color: 'transparent',
      animation: `${shimmer} 4s ease-in-out infinite`,
      overflow: 'hidden',
    },
  }))();

  return result.classes.shimmerText;
};
