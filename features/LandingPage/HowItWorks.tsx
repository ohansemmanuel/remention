import React from 'react';
import {
  IconBulb,
  IconRadar,
  IconChartLine,
  IconMessageDots,
  IconTargetArrow,
} from '@tabler/icons-react';
import { Stack, Container } from '@mantine/core';

import { CTA } from './CTA';
import { Showcase } from './Showcase';
import CompanyLogos from './companyLogos';

const timelineItems = [
  {
    icon: IconTargetArrow,
    title: 'Choose Your Keywords',
    description:
      'Select the keywords that matter most to your brand, and Remention will track them across social media platforms',
  },
  {
    icon: IconRadar,
    title: 'Real-Time Tracking',
    description:
      'Our platform monitors mentions of your chosen keywords on X, Facebook, Linkedin, Reddit, Threads, and Bluesky',
  },
  {
    icon: IconBulb,
    title: 'Opportunity Selection',
    description:
      "Remention's AI identifies high-quality, recent, and relevant conversations where your product fits naturally",
  },
  {
    icon: IconMessageDots,
    title: 'Reply Crafting',
    description:
      'AI generates authentic, helpful replies that engage the conversation and seamlessly mention your brand',
  },
  {
    icon: IconChartLine,
    title: 'Engage & Grow',
    description:
      'Post replies, build meaningful connections, and watch your brand thrive in real-time conversations',
  },
];

type Props = {
  isMobileViewport: boolean;
};

export default function HowItWorks({ isMobileViewport }: Props) {
  return (
    <Container
      py="5vh"
      size="lg"
      sx={(t) => ({
        borderRadius: t.radius.xl,
      })}
    >
      <Stack spacing="xl">
        <Showcase
          title="24/7 AI agents that beat any human sales reps team"
          subtitle="Remention AI agents work round the clock to find tailored opportunities for your business"
          videoUrl="/videos/247_agents.mp4"
          items={[
            {
              title: 'No manual work required',
              description: "Simply tell our AI agents what to look for and they'll get to work",
            },
            {
              title: 'No training required',
              description:
                'Remention will learn about your business by reading through public information from your website',
            },
            {
              title: 'Searching billions of conversations for you',
              description:
                'Remention will search through billions of conversations to find the most relevant ones for your business',
            },
          ]}
        />

        <Showcase
          title="Engage with customers where they are - in your brand voice"
          subtitle="Generate replies that are tailored to the conversation, mention your brand, and in your brand voice"
          videoUrl="/videos/ai_reply.mp4"
          items={[
            {
              title: 'Human in the loop',
              description: "You can review and approve or reject any reply before it's posted",
            },
            {
              title: 'Set tone and style',
              description:
                'Set the tone and style of your replies. Remention will follow your instructions',
            },
            {
              title: 'Regenerate replies',
              description:
                "If you're not happy with the reply, you can regenerate it with a simple click",
            },
            {
              title: 'Set custom reply instructions',
              description: 'Remention knows what to say. Tell it how you want it said',
            },
          ]}
        />

        <Showcase
          title="Get the most of every engagement with AI that knows your business"
          subtitle="Remention will learn about your business by reading through public information from your website"
          videoUrl="/videos/chat_with_ai.mp4"
          items={[
            {
              title: 'Chat with Remention in natural language',
              description:
                'Ask Remention to tweak your engagemnt replies to your liking. No need to be technical',
            },
            {
              title: 'Multi-language support',
              description:
                'Remention supports 100+ languages. No need to worry about language barriers',
            },
            {
              title: 'Add some extra humour?',
              description: 'Make every reply unique. Ask and you shall receive.',
            },
          ]}
        />

        <Showcase
          title="Cut through the noise with Agent Focus"
          subtitle="Keen on a particular sentiment? Remention will focus on that and ignore the rest"
          videoUrl="/videos/agent_focus.mp4"
          items={[
            {
              title: 'Save time with advanced AI',
              description:
                'Find the needle in the haystack. Remention will focus on the mentions that matter most to you',
            },
            {
              title: 'Save time with AI ratings',
              description:
                'Remention will automatically rate mentions based on their relevance to your brand and keywords. Saving you time and effort',
            },
          ]}
        />

        <Showcase
          title="Track conversations across all channels that matter"
          subtitle={<CompanyLogos />}
          videoUrl="/videos/smart_search_platforms.mp4"
          items={[
            {
              title: 'Find profiles on Linkedin?',
              description:
                'Remention will search through billions of profiles on Linkedin and return the most relevant ones',
            },
            {
              title: 'Find Influencers on Tiktok?',
              description:
                'Remention will search through billions of conversations on Tiktok and return the matching posts',
            },
            {
              title: 'Find customers on X?',
              description:
                'Remention will search through billions of conversations on X and return the most relevant ones',
            },
            {
              title: 'Need a custom channel?',
              description:
                'Available on request. We can add any channel to the platform. Just reach out to us',
            },
          ]}
        />
      </Stack>

      <CTA ctaText="Get started in just 2 minutes" />
    </Container>
  );
}
