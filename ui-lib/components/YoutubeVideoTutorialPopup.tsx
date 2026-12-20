import React, { useRef } from 'react';
import { Box, Center, Loader } from '@mantine/core';

import { Popup } from './Popup';

export const YoutubeVideoTutorialPopup = ({
  isOpen,
  close,
  url,
  title,
}: {
  url: string;
  title: string;
  isOpen: boolean;
  close: () => void;
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const loadingRef = useRef<HTMLDivElement | null>(null);

  return (
    <Popup isOpen={isOpen} onClose={close} size="xl">
      <Popup.Body>
        <Box
          mt="xl"
          ref={loadingRef}
          style={{
            display: 'block',
          }}
        >
          <Center>
            <Loader size="sm" />
          </Center>
        </Box>

        <Box
          pos="relative"
          sx={{
            overflow: 'hidden',
            /* 16:9 Aspect Ratio (divide 9 by 16 = 0.5625) */
            paddingTop: '56.25%',
            width: '100%',
          }}
        >
          <iframe
            ref={iframeRef}
            allowFullScreen
            style={{
              border: 0,
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              width: '100%',
              height: '100%',
              position: 'absolute',
              // Hide the iframe until it's loaded
              visibility: 'hidden',
            }}
            src={url}
            title={title}
            onLoad={() => {
              if (iframeRef.current && loadingRef.current) {
                iframeRef.current.style.visibility = 'visible';
                loadingRef.current.style.display = 'none';
              }
            }}
          />
        </Box>
      </Popup.Body>
    </Popup>
  );
};
