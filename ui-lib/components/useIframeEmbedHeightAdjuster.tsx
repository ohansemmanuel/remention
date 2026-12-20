import { useEffect, useRef } from 'react';

export const useIframeEmbedHeightAdjuster = () => {
  const prevHeightRef = useRef<number>(0);

  useEffect(() => {
    const sendHeight = () => {
      const currentHeight = document.body.scrollHeight;
      if (currentHeight !== prevHeightRef.current) {
        prevHeightRef.current = currentHeight;
        window.parent.postMessage({ frameHeight: currentHeight }, '*');
      }
    };

    // Send initial height
    sendHeight();

    // Set up MutationObserver to watch for DOM changes
    const observer = new MutationObserver(sendHeight);
    observer.observe(document.body, {
      attributes: true,
      childList: true,
      subtree: true,
    });

    // Set up interval to check for height changes (fallback)
    const interval = setInterval(sendHeight, 500);

    // Clean up
    return () => {
      observer.disconnect();
      clearInterval(interval);
    };
  }, []);

  return null;
};
