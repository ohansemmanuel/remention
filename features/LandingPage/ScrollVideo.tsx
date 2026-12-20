import { Box } from '@mantine/core';
import { useEffect, useRef } from 'react';

type Props = {
  url: string;
};

export function ScrollVideo({ url }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            videoRef.current?.play();
          } else {
            videoRef.current?.pause();
          }
        });
      },
      { threshold: 0.5 } // Trigger when 50% of video is visible
    );

    if (videoRef.current) {
      observer.observe(videoRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <Box
      loop
      muted
      maw="100%"
      src={url}
      playsInline
      ref={videoRef}
      component="video"
      sx={(t) => ({
        borderRadius: t.radius.lg,
        overflow: 'hidden',
      })}
    >
      <source src={url} type="video/mp4" />
    </Box>
  );
}
