import { Text, Stack, rem, Space, Container } from '@mantine/core';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useAnimate, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';

import { Msg } from './types';
import { InitialTestimonials } from './InitialTestimonials';
import { CTA } from './CTA';

type Props = {
  onMsg: (msg: Msg) => void;
  isMobileViewport: boolean;
  isMediumViewport: boolean;
};

// scroll scrub effect
export const Hero = ({ onMsg, isMediumViewport, isMobileViewport }: Props) => {
  const { scrollY } = useScroll();
  const heroSectionRef = useRef<HTMLDivElement>(null);
  const [heroContainerRef, animateHeroContainer] = useAnimate();

  const [heroSectionHeight, setHeroSectionHeight] = useState(0);
  const scrollHeight = useMemo(() => heroSectionHeight, [heroSectionHeight]);

  const messageScaleProgress = useTransform(
    scrollY,
    [0, scrollHeight],
    isMediumViewport ? [1.4, 2.2] : [2, 5]
  );

  const messageExitOpacityProgress = useTransform(
    scrollY,
    [scrollHeight, heroSectionHeight - scrollHeight],
    [1, 0]
  );

  const heroScaleProgress = useTransform(scrollY, [0, scrollHeight], [1, 1 / 4]);
  const messageOpacityProgress = useTransform(scrollY, [0, scrollHeight], [0.6, 1]);
  const dimMessageOpacityProgress = useTransform(scrollY, [0, scrollHeight], [0.8, 0.1]);

  useMotionValueEvent(scrollY, 'change', (currentScrollY) => {
    const isAnimationComplete = currentScrollY >= scrollHeight;

    animateHeroContainer(heroContainerRef.current, {
      opacity: isAnimationComplete ? 0 : 1,
    });

    onMsg({
      type: 'hero_animation_complete_status',
      payload: isAnimationComplete,
    });
  });

  useEffect(() => {
    const hero = heroSectionRef.current;

    if (!hero) return;

    const onResize = () => {
      const updatedHeight = hero.offsetHeight;
      setHeroSectionHeight(updatedHeight);
    };

    onResize();

    window.addEventListener('resize', onResize);

    // eslint-disable-next-line consistent-return
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <Container size="md">
      <motion.div
        style={{
          height: '200vh',
        }}
        ref={heroSectionRef}
      >
        <Stack
          mt="10vh"
          top={200}
          pos="sticky"
          align="center"
          justify="center"
          sx={() => ({
            height: '100vh',
            width: '100%',
          })}
        >
          <Text
            mx="auto"
            fw={500}
            align="center"
            sx={{
              lineHeight: 1.2,
            }}
          >
            <motion.p
              initial={{ scale: 1, y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              style={{
                scale: messageScaleProgress,
                fontWeight: 900,
                opacity: messageExitOpacityProgress,
              }}
            >
              <motion.span
                style={{
                  opacity: dimMessageOpacityProgress,
                }}
                initial={{
                  opacity: 0.5,
                }}
              >
                Stop missing <br />{' '}
              </motion.span>{' '}
              <motion.span
                style={{
                  opacity: messageOpacityProgress,
                }}
                initial={{
                  opacity: 0.5,
                }}
              >
                key conversions.
              </motion.span>
              <br />{' '}
              <motion.span
                style={{
                  opacity: dimMessageOpacityProgress,
                }}
                initial={{
                  opacity: 0.5,
                }}
              >
                Remention finds them
              </motion.span>{' '}
              <br />{' '}
              <motion.span
                style={{
                  opacity: messageOpacityProgress,
                }}
                initial={{
                  opacity: 0.5,
                }}
              >
                while you sleep
              </motion.span>
            </motion.p>
          </Text>

          <Space h="20vh" />

          <motion.div
            ref={heroContainerRef}
            initial={{ scale: 1, opacity: 0 }}
            animate={{ opacity: 1 }}
            style={{
              paddingLeft: rem(20),
              paddingRight: rem(20),
              width: '100%',
              position: 'absolute',
              maxWidth: '100%',
              overflow: 'hidden',
              scale: heroScaleProgress,
              bottom: rem(isMobileViewport ? 120 : 60),
            }}
          />

          <InitialTestimonials isMobileViewport={isMobileViewport} />
          <Space h="xl" />
          <Space h="xl" />
          <CTA fullWidth={false} ctaText="Start Your Free Trial Today" />
        </Stack>
      </motion.div>
    </Container>
  );
};
