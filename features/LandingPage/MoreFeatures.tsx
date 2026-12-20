import React from 'react';
import {
  IconTags,
  IconSocial,
  IconFriends,
  IconBrandWechat,
  IconStereoGlasses,
  IconBuildingWarehouse,
} from '@tabler/icons-react';
import { Stack, Space, Container, Box, Image } from '@mantine/core';

import { CTA } from './CTA';
import { FeatureBox } from './FeatureBox';
import { SectionHeading } from './SectionHeading';
import { FeatureBoxContainer } from './FeatureBoxContainer';

type Props = {
  isMobileViewport: boolean;
};

export default function MoreFeatures({ isMobileViewport }: Props) {
  const mih = '70vh';

  return (
    <Box mih={mih} my="10vh">
      <Container
        size="lg"
        sx={(t) => ({
          borderRadius: t.radius.lg,
        })}
      >
        <Stack px="lg">
          <SectionHeading title="Everything you need" subtitle="In one platform!" />

          <Space h="md" />
          <Space h="md" />

          <FeatureBoxContainer isMobileViewport={isMobileViewport}>
            <FeatureBox
              size="normal"
              icon={<IconSocial strokeWidth={2} size={25} />}
              bg="rgb(241,29,100, 0.05)"
              isMobileViewport={isMobileViewport}
              description="The only platform that captures and tracks conversations across X, Facebook, Reddit, Threads, Bluesky, and more"
              title="10X your Product Reach"
            />

            <FeatureBox
              size="large"
              title="Bring your Team Onboard"
              bg="rgb(241,29,100, 0.05)"
              isMobileViewport={isMobileViewport}
              icon={<IconFriends size={25} strokeWidth={2} />}
              description="Invite your team to collaborate seamlessly on projects with ease. Share insights and work together to maximize engagement"
            />
          </FeatureBoxContainer>

          <FeatureBoxContainer isMobileViewport={isMobileViewport}>
            <FeatureBox
              size="large"
              title="Scalable Workspaces"
              bg="rgb(241,29,100, 0.05)"
              isMobileViewport={isMobileViewport}
              icon={<IconBuildingWarehouse size={25} strokeWidth={2} />}
              description="Manage multiple projects within a single platform for efficient brand engagement and seamless project organization"
            />

            <FeatureBox
              size="normal"
              icon={<IconStereoGlasses size={25} strokeWidth={2} />}
              bg="rgb(241,29,100, 0.05)"
              isMobileViewport={isMobileViewport}
              title="AI-Powered Insights"
              description="Identify the most relevant conversations where your brand can engage authentically."
            />
          </FeatureBoxContainer>

          <FeatureBoxContainer isMobileViewport={isMobileViewport}>
            <FeatureBox
              size="normal"
              icon={<IconBrandWechat size={25} strokeWidth={2} />}
              bg="rgb(241,29,100, 0.05)"
              isMobileViewport={isMobileViewport}
              description="Let AI craft meaningful replies that genuinely help the conversation but also intuitively promote your product"
              title="Authentic Reply Generation"
            />

            <FeatureBox
              size="large"
              title="Custom Keyword Tracking"
              bg="rgb(241,29,100, 0.05)"
              isMobileViewport={isMobileViewport}
              icon={<IconTags strokeWidth={2} size={25} />}
              description="Choose the keywords that matter most to your brand for precise monitoring. Track competitors, relevant topics, and more"
            />
          </FeatureBoxContainer>

          <Space h="md" />
          <Space h="md" />
        </Stack>
      </Container>

      <Container size="xs">
        <CTA ctaText="See Remention in Action" />
      </Container>

      <Space h="lg" />
      <Space h="lg" />
      <Space h="lg" />
    </Box>
  );
}
