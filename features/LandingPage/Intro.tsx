import React from 'react';
import { useScroll, useTransform } from 'framer-motion';
import { rem, Title, Text, Space, Center, Container, Image } from '@mantine/core';

import { MotionBox } from '@app/ui-lib/components/MotionBox';

import { CTA } from './CTA';

type Props = {
  isMobileViewport: boolean;
};

export const Intro = ({ isMobileViewport }: Props) => {
  const containerRef = React.useRef(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });
  const scale = useTransform(scrollYProgress, [0, 0.5], [1, 0.75]);

  return (
    <MotionBox
      mt="xs"
      mx="auto"
      ref={containerRef}
      maw={isMobileViewport ? '100vw' : '95vw'}
      style={{ scale: scale.get() }}
    >
      <Container size="md" py="md" h="100%">
        <Center px="xl" mih="calc(90vh - 120px)">
          <div
            style={{
              gap: rem(10),
              display: 'flex',
              alignItems: 'center',
              flexDirection: 'column',
            }}
          >
            {/* NB: uses CSS classes for animation to prevent blocking JS as this is the Hero section */}
            <div className="fade-in" style={{ animationDelay: '0s' }}>
              <Image width={100} alt="Remention" radius="50%" src="/images/brand/icon.png" />
            </div>

            <div className="fade-in" style={{ animationDelay: '0.2s' }}>
              <a
                href="https://www.producthunt.com/posts/remention?embed=true&utm_source=badge-top-post-badge&utm_medium=badge&utm_souce=badge-remention"
                target="_blank"
              >
                <img
                  src="https://api.producthunt.com/widgets/embed-image/v1/top-post-badge.svg?post_id=616024&theme=dark&period=daily&t=1739170480927"
                  alt="Remention - Place&#0032;your&#0032;product&#0032;in&#0032;billions&#0032;of&#0032;online&#0032;discussions&#0032;with&#0032;AI | Product Hunt"
                  style={{ width: '250px', height: '54px' }}
                  width="250"
                  height="54"
                />
              </a>
            </div>

            <div className="fade-in" style={{ animationDelay: '0.4s' }}>
              <Title
                order={1}
                size="h1"
                sx={(t) => ({
                  fontSize: rem(62),
                  lineHeight: rem(80),
                  textAlign: 'center',

                  [t.fn.smallerThan('md')]: {
                    fontSize: rem(56),
                    lineHeight: rem(70),
                  },

                  [t.fn.smallerThan('sm')]: {
                    fontSize: rem(35),
                    lineHeight: rem(45),
                  },
                })}
              >
                Get New Customers <br />
                in Minutes
              </Title>
            </div>

            <div className="fade-in" style={{ animationDelay: '0.6s' }}>
              <Text
                align="center"
                sx={(t) => ({
                  opacity: 0.6,
                  fontSize: rem(22),

                  [t.fn.smallerThan('md')]: {
                    fontSize: rem(14.4),
                  },
                })}
                mx="auto"
              >
                AI-powered social monitoring from billions of online conversations
              </Text>
            </div>

            <Space h="xs" />

            <div
              className="fade-in"
              style={{ animationDelay: '0.8s', width: isMobileViewport ? '100%' : '80%' }}
            >
              <Container size="xs">
                <CTA ctaText="Try Remention AI for free" />
              </Container>
            </div>
          </div>
        </Center>
      </Container>
    </MotionBox>
  );
};
