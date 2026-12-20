import dynamic from 'next/dynamic';
import { useCallback } from 'react';
import { DefaultSeo } from 'next-seo';
import { useMediaQuery, useSetState } from '@mantine/hooks';
import { em, useMantineTheme, getBreakpointValue } from '@mantine/core';

import { LandingPageSEO } from '@app/constants/seo';
import { assertNever } from '@app/utils/assertNever';

import { Hero } from './Hero';
import { Intro } from './Intro';
import { State, Msg } from './types';
import ProductDemo from './ProductDemo';

const MoreFeatures = dynamic(() => import('./MoreFeatures').then((mod) => mod.default)) as any;
const Pricing = dynamic(() => import('./Pricing').then((mod) => mod.default)) as any;
const FAQ = dynamic(() => import('./Faq').then((mod) => mod.default)) as any;
const TenX = dynamic(() => import('./TenX').then((mod) => mod.default)) as any;
const HowItWorks = dynamic(() => import('./HowItWorks').then((mod) => mod.default)) as any;
const Why = dynamic(() => import('./Why').then((mod) => mod.default)) as any;

const REMENTION_FAQ = [
  {
    question: 'Is there a free trial?',
    answer: 'Yes! You can sign up and try Remention for free for 3 days.',
  },
  {
    question: 'What social media platforms does Remention support?',
    answer:
      'Remention tracks conversations on  X, Facebook, Linkedin, Reddit, Threads, and Bluesky',
  },
  {
    question: 'How do I start tracking keywords?',
    answer:
      'Simply create a project and add the keywords you want to monitor. Remention will handle the rest.',
  },
  {
    question: 'How does Remention find relevant conversations?',
    answer:
      'Our AI scans social media in real-time to identify high-quality, relevant conversations where your brand can engage naturally.',
  },
  {
    question: 'Does Remention use bots to post online?',
    answer:
      'No! Remention is a human-in-the-loop platform that uses AI to find and engage with relevant conversations.',
  },
  {
    question: 'Can Remention generate replies for me?',
    answer:
      "Yes! Remention's AI crafts authentic, helpful replies that include your product when it makes sense.",
  },
  {
    question: 'Can I invite my team to use Remention?',
    answer:
      'Absolutely! You can invite your team to collaborate on projects, making it easy to work together.',
  },
  {
    question: "What's the time investment to get started?",
    answer:
      'Setting up Remention takes just a few minutes. Once your project is live, the platform does the heavy lifting for you.',
  },
  {
    question: 'How do I get started with Remention?',
    answer:
      'Sign up, create a project, and add your keywords. Remention will immediately start tracking and finding opportunities for you.',
  },
];

export const LandingPage = () => {
  const theme = useMantineTheme();
  const md = getBreakpointValue(theme.breakpoints.md);
  const sm = getBreakpointValue(theme.breakpoints.sm);

  const isMobileViewport = useMediaQuery(`(max-width: ${em(sm)})`);
  const isMediumViewport = useMediaQuery(`(max-width: ${em(md)})`);

  const [, setState] = useSetState<State>({
    heroAnimationComplete: false,
  });

  const onMsg = useCallback((msg: Msg) => {
    switch (msg.type) {
      case 'hero_animation_complete_status':
        setState((prevState) => ({
          ...prevState,
          heroAnimationComplete: msg.payload,
        }));
        break;

      default:
        assertNever(msg.type);
    }
  }, []);

  return (
    <>
      <DefaultSeo {...LandingPageSEO} />
      <Intro isMobileViewport={isMobileViewport} />

      <ProductDemo isMobileViewport={isMobileViewport} />

      <Hero onMsg={onMsg} isMobileViewport={isMobileViewport} isMediumViewport={isMediumViewport} />

      <HowItWorks isMobileViewport={isMobileViewport} />

      <MoreFeatures isMobileViewport={isMobileViewport} />

      <Why />

      <Pricing />

      <FAQ qa={REMENTION_FAQ} />

      <TenX />
    </>
  );
};
