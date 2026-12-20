import { Container, rem, Space, Stack } from '@mantine/core';
import { DeviceWatchStats, RobotOff, WritingSign, Bulb } from 'tabler-icons-react';

import { Item } from '@app/ui-lib/components/Item';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';

import { SectionHeading } from './SectionHeading';
import { CTA } from './CTA';

type WhyItem = {
  icon: typeof DeviceWatchStats;
  title: string;
  description: string;
};

const WHY_ITEMS: WhyItem[] = [
  {
    icon: DeviceWatchStats,
    title: 'You will save up to 60 hours monthly',
    description:
      'Monitoring each social network for each keyword costs you over 2 hours per day. Remention automates the process of finding and engaging with relevant conversations, saving you time and allowing you to focus on other tasks',
  },
  {
    icon: RobotOff,
    title: 'No bots, no spam',
    description:
      'Remention is a human-in-the-loop platform. We never use bots to auto post content. You will always be in control',
  },
  {
    icon: Bulb,
    title: 'Never run out of ideas',
    description:
      'Remention uses AI to generate replies. You can always edit the replies to fit your brand voice',
  },
  {
    icon: WritingSign,
    title: 'Lead generation 24/7',
    description:
      'Remention continuously monitors social media to find potential leads and opportunities via your keywords and knowledge base - while you sleep',
  },
];

export default function Why() {
  return (
    <Container
      pt="5vh"
      pb="20vh"
      size="sm"
      sx={(t) => ({
        borderRadius: t.radius.xl,
      })}
    >
      <Stack align="start">
        <SectionHeading title="Why Remention?" subtitle="Get the exposure your product deserves" />
        <Space h="md" />

        <ItemGroup>
          {WHY_ITEMS.map(({ icon: Icon, title, description }) => (
            <Item key={title}>
              <Item.Avatar color="pink">
                <Icon size={rem(24)} />
              </Item.Avatar>
              <Item.Content>
                <Item.Title>{title}</Item.Title>
                <Item.Description>{description}</Item.Description>
              </Item.Content>
            </Item>
          ))}
        </ItemGroup>

        <Space h="md" />
        <CTA fullWidth ctaText="Get the exposure your product deserves" />
      </Stack>
    </Container>
  );
}
