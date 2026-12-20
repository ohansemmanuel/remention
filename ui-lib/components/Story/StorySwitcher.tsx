import {
  em,
  Group,
  Modal,
  ActionIcon,
  getBreakpointValue,
  getDefaultZIndex,
  useMantineTheme,
} from '@mantine/core';
import { motion } from 'framer-motion';
import Autoplay from 'embla-carousel-autoplay';
import { useMediaQuery } from '@mantine/hooks';
import { Carousel, Embla } from '@mantine/carousel';
import React, { useState, Children, useRef, useEffect } from 'react';
import { IconX, IconPlayerPause, IconPlayerPlay } from '@tabler/icons-react';

type Props = {
  defaultIsOpen?: boolean;
  open?: boolean;
  onClose?: () => void;
  onFinish?: () => void;
  labelButtonClose?: string;
  labelButtonPrev?: string;
  labelButtonNext?: string;
  labelButtonPause?: string;
  labelButtonPlay?: string;
  initialSlide?: number;
  waitOnLastSlide?: boolean;
  children: React.ReactNode;
  storyTimeout?: number;
};

const MotionCarouselSlide = motion(Carousel.Slide);

export const StorySwitcher = ({
  children,
  open = false,
  initialSlide = 0,
  onClose = () => {},
  onFinish = () => {},
  waitOnLastSlide = true,
  labelButtonPlay = 'Play',
  labelButtonPause = 'Pause',
  labelButtonClose = 'Close',
  storyTimeout = 5000,
}: Props) => {
  const theme = useMantineTheme();
  const [paused, setPaused] = useState(false);
  const [active, setActive] = useState(initialSlide);

  const sm = getBreakpointValue(theme.breakpoints.sm);
  const isMobileViewport = useMediaQuery(`(max-width: ${em(sm)})`);

  const [embla, setEmbla] = useState<Embla | null>(null);
  const autoplay = useRef(Autoplay({ delay: storyTimeout, loop: false }));

  const slides = Children.toArray(children);
  const isLastSlide = active === slides.length - 1;

  const handleSlideChange = (index: number) => {
    setActive(index);
  };

  useEffect(() => {
    let lastSlideTimeout: NodeJS.Timeout;
    let finishTimeout: NodeJS.Timeout;

    if (isLastSlide && embla) {
      lastSlideTimeout = setTimeout(() => {
        autoplay.current.stop();
        setPaused(true);
      }, storyTimeout - 300);

      if (waitOnLastSlide) {
        // Stay on last slide
      } else {
        // Wait briefly then trigger onFinish
        finishTimeout = setTimeout(() => {
          onClose();
          onFinish();
        }, storyTimeout);
      }
    }

    // Cleanup timeouts on unmount or when dependencies change
    return () => {
      clearTimeout(lastSlideTimeout);
      clearTimeout(finishTimeout);
    };
  }, [isLastSlide, embla, onClose, onFinish, storyTimeout, waitOnLastSlide]);

  const close = () => {
    onClose();
    onFinish();
    setPaused(false);
  };

  return (
    <Modal.Root fullScreen opened={open} onClose={close} bg="transparent">
      <Modal.Overlay opacity={0.3} blur={2} />

      <Modal.Content
        sx={(t) => ({
          width: '100vw',
          height: '100vh',
          background: 'transparent',
        })}
      >
        <motion.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          key={active}
          style={{
            top: 0,
            left: 0,
            height: 2,
            width: '100%',
            position: 'absolute',
            transformOrigin: '0%',
            zIndex: getDefaultZIndex('modal'),
            background: theme.colors.pink[5],
          }}
          transition={{ duration: storyTimeout / 1000, ease: 'linear' }}
        />

        <Group
          p={6}
          spacing={3}
          position="right"
          sx={(t) => ({
            top: 10,
            right: 10,
            zIndex: 2,
            position: 'absolute',
            borderRadius: t.radius.xl,
            background: t.colors.dark[5],
          })}
        >
          <ActionIcon
            variant="subtle"
            onClick={() => {
              if (autoplay.current.isPlaying()) {
                autoplay.current.stop();
                setPaused(true);
              } else {
                autoplay.current.play();
                setPaused(false);
              }
            }}
            title={paused ? labelButtonPlay : labelButtonPause}
          >
            {paused ? <IconPlayerPlay size={18} /> : <IconPlayerPause size={18} />}
          </ActionIcon>
          <ActionIcon variant="subtle" onClick={close} title={labelButtonClose}>
            <IconX size={18} />
          </ActionIcon>
        </Group>

        <Carousel
          loop={false}
          height="70vh"
          align="center"
          slideSize="50%"
          slideGap="xl"
          withIndicators
          dragFree={false}
          slidesToScroll={1}
          withControls={true}
          plugins={[autoplay.current]}
          onSlideChange={(index) => {
            handleSlideChange(index);
            if (index === 0 && active === slides.length - 1) {
              // Prevent backwards loop
              embla?.scrollTo(slides.length - 1);
            }
          }}
          initialSlide={initialSlide}
          getEmblaApi={setEmbla}
          sx={{
            top: '50%',
            left: '50%',
            maxWidth: '100vw',
            position: 'absolute',
            transform: 'translate(-50%, -50%)',
          }}
          styles={{
            indicators: {
              bottom: -20,
            },
            control: {
              border: 0,
              color: 'white',
              background: theme.colors.dark[8],
              borderRadius: theme.radius.xl,
            },
          }}
        >
          {slides.map((slide, index) => (
            <MotionCarouselSlide
              key={index}
              initial={{ scale: 1 }}
              animate={{
                scale: active === index ? 1 : 0.8,
                transition: {
                  duration: 0.3,
                  ease: 'easeInOut',
                },
              }}
              sx={(theme) => ({
                transition: 'all 0.3s ease',
                maxWidth: isMobileViewport ? '90%' : '500px',
              })}
            >
              {slide}
            </MotionCarouselSlide>
          ))}
        </Carousel>
      </Modal.Content>
    </Modal.Root>
  );
};
