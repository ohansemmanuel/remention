import {
  useRef,
  useState,
  useEffect,
  ReactNode,
  useCallback,
  ComponentPropsWithoutRef,
} from 'react';
import { AnimatePresence } from 'framer-motion';
import { IconChevronUp, IconChevronDown } from '@tabler/icons-react';
import { Box, ScrollArea, ActionIcon, Tooltip } from '@mantine/core';

import { assertNever } from '@app/utils/assertNever';

import { MotionBox } from '../MotionBox';

type ScrollAreaAutosizeProps = ComponentPropsWithoutRef<typeof ScrollArea.Autosize>;

type ScrollIndicatorMode =
  | { type: 'buttons'; bottomOffset?: number; topOffset?: number }
  | { type: 'gradient'; fadeHeight?: number };

type Props = {
  children: ReactNode;
  scrollAreaProps: ScrollAreaAutosizeProps;
  mode?: ScrollIndicatorMode;
};

const topButtonVariants = {
  initial: { opacity: 0, scale: 0.8, y: -10 },
  animate: { opacity: 0.9, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.8, y: -10 },
};

const bottomButtonVariants = {
  initial: { opacity: 0, scale: 0.8, y: 10 },
  animate: { opacity: 0.9, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.8, y: 10 },
};

export const ScrollFadeContainer = ({
  children,
  scrollAreaProps,
  mode = { type: 'buttons', bottomOffset: -50, topOffset: 8 },
}: Props) => {
  const [showTopIndicator, setShowTopIndicator] = useState(false);
  const [showBottomIndicator, setShowBottomIndicator] = useState(false);

  const rafRef = useRef<number | null>(null);
  const internalViewportRef = useRef<HTMLDivElement | null>(null);

  /**
   * Merge the internal viewport ref with any external ref passed via scrollAreaProps.
   * This ensures both the internal scroll indicator logic and external autoscroll (in the case of useAIChat) work correctly.
   */
  const mergedViewportRef = useCallback(
    (node: HTMLDivElement | null) => {
      // Set internal ref
      internalViewportRef.current = node;

      // Set external ref if provided
      const externalRef = scrollAreaProps.viewportRef;
      if (externalRef) {
        if (typeof externalRef === 'function') {
          externalRef(node);
        } else {
          externalRef.current = node;
        }
      }
    },
    [scrollAreaProps.viewportRef]
  );

  const checkScroll = () => {
    const viewport = internalViewportRef.current;
    if (!viewport) return;

    const { scrollTop, scrollHeight, clientHeight } = viewport;

    // Show top indicator if scrolled down from top (with 10px threshold)
    const shouldShowTop = scrollTop > 10;
    const shouldShowBottom = scrollTop + clientHeight < scrollHeight - 10;

    // Only update state if values actually changed to avoid unnecessary re-renders
    setShowTopIndicator((prev) => (prev !== shouldShowTop ? shouldShowTop : prev));
    setShowBottomIndicator((prev) => (prev !== shouldShowBottom ? shouldShowBottom : prev));
  };

  const handleScrollChange = () => {
    // Cancel any pending animation frame
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }

    // Schedule check for next animation frame
    rafRef.current = requestAnimationFrame(checkScroll);
  };

  const scrollToTop = () => {
    internalViewportRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToBottom = () => {
    const viewport = internalViewportRef.current;
    if (!viewport) return;

    viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' });
  };

  useEffect(() => {
    const viewport = internalViewportRef.current;
    if (!viewport) return;

    // Check initial scroll state with a small delay to ensure content is rendered
    const timeoutId = setTimeout(checkScroll, 100);

    // Set up ResizeObserver to check when content changes
    const resizeObserver = new ResizeObserver(() => {
      // Use RAF for resize as well
      handleScrollChange();
    });
    resizeObserver.observe(viewport);

    return () => {
      clearTimeout(timeoutId);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
      resizeObserver.disconnect();
    };
  }, []);

  const renderTopIndicator = () => {
    switch (mode.type) {
      case 'buttons':
        return (
          <AnimatePresence>
            {showTopIndicator && (
              <MotionBox
                key="top-button"
                initial="initial"
                animate="animate"
                exit="exit"
                variants={topButtonVariants}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                sx={{
                  position: 'absolute',
                  top: mode.topOffset ?? 8,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  zIndex: 10,
                }}
              >
                <Tooltip label="Scroll to top" color="dark">
                  <ActionIcon
                    size="lg"
                    radius="xl"
                    variant="filled"
                    onClick={scrollToTop}
                    sx={(theme) => ({
                      '&:hover': {
                        opacity: 1,
                      },

                      boxShadow: theme.shadows.xl,
                      transition: 'opacity 200ms ease-in-out',
                    })}
                  >
                    <IconChevronUp size={18} stroke={3} />
                  </ActionIcon>
                </Tooltip>
              </MotionBox>
            )}
          </AnimatePresence>
        );

      case 'gradient':
        return (
          <Box
            sx={(theme) => ({
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: `${mode.fadeHeight ?? 40}px`,
              background: `linear-gradient(to bottom, ${
                theme.colorScheme === 'dark' ? theme.colors.dark[8] : theme.white
              } 0%, transparent 100%)`,
              pointerEvents: 'none',
              zIndex: 10,
              opacity: showTopIndicator ? 1 : 0,
              transition: 'opacity 200ms ease-in-out',
            })}
          />
        );

      default:
        return assertNever(mode);
    }
  };

  const renderBottomIndicator = () => {
    switch (mode.type) {
      case 'buttons':
        return (
          <AnimatePresence>
            {showBottomIndicator && (
              <MotionBox
                exit="exit"
                animate="animate"
                initial="initial"
                key="bottom-button"
                variants={bottomButtonVariants}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                sx={{
                  left: '50%',
                  zIndex: 10,
                  position: 'absolute',
                  transform: 'translateX(-50%)',
                  bottom: mode.bottomOffset ?? -50,
                }}
              >
                <Tooltip label="Scroll to bottom" color="dark">
                  <ActionIcon
                    size="lg"
                    radius="xl"
                    variant="filled"
                    onClick={scrollToBottom}
                    sx={(theme) => ({
                      boxShadow: theme.shadows.xl,
                      transition: 'opacity 200ms ease-in-out',
                      '&:hover': {
                        opacity: 1,
                      },
                    })}
                  >
                    <IconChevronDown size={20} stroke={2} />
                  </ActionIcon>
                </Tooltip>
              </MotionBox>
            )}
          </AnimatePresence>
        );

      case 'gradient':
        return (
          <Box
            sx={(theme) => ({
              left: 0,
              right: 0,
              bottom: 0,
              position: 'absolute',
              height: `${mode.fadeHeight ?? 40}px`,
              background: `linear-gradient(to top, ${theme.colors.dark[8]} 0%, transparent 100%)`,
              pointerEvents: 'none',
              zIndex: 10,
              opacity: showBottomIndicator ? 1 : 0,
              transition: 'opacity 200ms ease-in-out',
            })}
          />
        );

      default:
        return assertNever(mode);
    }
  };

  const { viewportRef: _externalViewportRef, ...restScrollAreaProps } = scrollAreaProps;

  return (
    <Box
      sx={{
        width: '100%',
        height: '100%',
        position: 'relative',
      }}
    >
      {renderTopIndicator()}

      {/* Scrollable content */}
      <ScrollArea.Autosize
        {...restScrollAreaProps}
        viewportRef={mergedViewportRef}
        onScrollPositionChange={handleScrollChange}
      >
        {children}
      </ScrollArea.Autosize>

      {renderBottomIndicator()}
    </Box>
  );
};
