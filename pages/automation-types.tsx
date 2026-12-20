import React from 'react';
import Head from 'next/head';
import {
  IconBolt,
  IconCrown,
  IconAntenna,
  IconBrandReddit,
  IconWebhook,
} from '@tabler/icons-react';
import Link from 'next/link';
import {
  Title,
  Text,
  Card,
  Stack,
  Group,
  Badge,
  List,
  Box,
  Anchor,
  Space,
  SimpleGrid,
} from '@mantine/core';

import { APP_NAME } from '@app/constants/app';
import { Layout } from '@app/ui-lib/components/Layout';
import { ROUTES } from '@app/constants/routes';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';

export default function AutomationTypesPage() {
  return (
    <>
      <Head>
        <title>{`Understanding Automations - Regular vs Business | ${APP_NAME}`}</title>
        <meta
          name="description"
          content={`Understand the difference between regular automations and business automations on ${APP_NAME}.`}
        />
      </Head>

      <Layout
        variant="static_action"
        withLogo
        withPoweredBy={false}
        styles={{
          outerContainerMaxWidth: '1000px',
          outerContainerWidth: '900px',
          innerContainerSize: 'lg',
        }}
      >
        <Stack spacing="xl">
          <Box ta="center">
            <Title order={1} mb="md">
              Understanding Automations Types
            </Title>
            <Text size="lg" color="dimmed">
              Learn the key differences between Regular and Business Automations
            </Text>
          </Box>

          {/* Regular Automations */}
          <SimpleGrid cols={2} spacing="xl" breakpoints={[{ maxWidth: 'md', cols: 1 }]}>
            <Card shadow="sm" padding="lg" radius="lg" bg="dark.7">
              <Stack spacing="sm">
                <Group spacing="xs">
                  <IconBolt size={24} color="gray" />
                  <Title order={2} size="h3">
                    Regular Automations
                  </Title>
                  <Badge color="blue" variant="light">
                    All Plans
                  </Badge>
                </Group>

                <Text color="dimmed" size="md">
                  Standard automations available on all subscription tiers (Starter, Pro, Max).
                </Text>

                <Space h="sm" />

                <Stack spacing="xs">
                  <Text weight={500} size="sm">
                    Available Triggers:
                  </Text>
                  <List size="sm" spacing="xs">
                    <List.Item icon={<IconAntenna size={16} />}>
                      <strong>New Mention:</strong> Triggers when keywords are mentioned across
                      social platforms
                    </List.Item>
                  </List>
                </Stack>

                <Stack spacing="xs">
                  <Text weight={500} size="sm">
                    Available Actions:
                  </Text>
                  <List size="sm" spacing="xs">
                    <List.Item>AI Agent (text generation)</List.Item>
                    <List.Item>Content Gatekeeper</List.Item>
                    <List.Item>Text Humaniser</List.Item>
                    <List.Item>Post Reply</List.Item>
                    <List.Item>Get Notified</List.Item>
                    {/* Webhook for Pro+ plans */}
                  </List>
                </Stack>

                <Stack spacing="xs">
                  <Text weight={500} size="sm">
                    Templates Include:
                  </Text>
                  <List size="sm" spacing="xs">
                    <List.Item>Post to Slack</List.Item>
                    <List.Item>Post to Discord</List.Item>
                    <List.Item>Auto Keyword Responder</List.Item>
                  </List>
                </Stack>
              </Stack>
            </Card>

            {/* Business Automations */}
            <Card shadow="sm" padding="lg" radius="lg" bg="dark.7">
              <Stack spacing="md">
                <Group spacing="xs">
                  <IconCrown size={24} color="yellow" />
                  <Title order={2} size="h3">
                    Business Automations
                  </Title>
                  <Badge color="yellow" variant="filled">
                    Max Plan Only
                  </Badge>
                </Group>

                <Text color="dimmed">
                  Advanced automations designed for business-scale operations and sophisticated
                  workflows.
                </Text>

                <Stack spacing="xs">
                  <Text weight={500} size="sm">
                    Additional Triggers:
                  </Text>
                  <List size="sm" spacing="xs">
                    <List.Item icon={<IconBrandReddit size={16} />}>
                      <strong>New Reddit Post:</strong> Monitor specific subreddits for new posts
                    </List.Item>
                  </List>
                </Stack>

                <Stack spacing="xs">
                  <Text weight={500} size="sm">
                    Advanced Features:
                  </Text>
                  <List size="sm" spacing="xs">
                    <List.Item>Subreddit ratio-based targeting</List.Item>
                    <List.Item>Multi-platform orchestration</List.Item>
                    <List.Item>Advanced workflow patterns</List.Item>
                    <List.Item icon={<IconWebhook size={16} />}>
                      Webhook integrations (Pro+ plans)
                    </List.Item>
                  </List>
                </Stack>

                <Stack spacing="xs">
                  <Text weight={500} size="sm">
                    Business Templates:
                  </Text>
                  <List size="sm" spacing="xs">
                    <List.Item>
                      <strong>Reddit Karma Builder:</strong> Automatically build Reddit karma by
                      engaging with beginner-friendly subreddits
                    </List.Item>
                  </List>
                </Stack>
              </Stack>
            </Card>
          </SimpleGrid>

          {/* Quick Comparison */}
          <Card shadow="sm" padding="lg" radius="lg" bg="dark.7">
            <Stack spacing="md">
              <Title order={3}>Quick Comparison</Title>
              <Group position="apart" grow>
                <Stack spacing="xs">
                  <Text weight={500}>Regular Automations</Text>
                  <List size="sm">
                    <List.Item>Available on all plans</List.Item>
                    <List.Item>Keyword-based triggers</List.Item>
                    <List.Item>Basic notification & response actions</List.Item>
                    <List.Item>Perfect for content monitoring</List.Item>
                  </List>
                </Stack>
                <Stack spacing="xs">
                  <Text weight={500}>Business Automations</Text>
                  <List size="sm">
                    <List.Item>Max plan required</List.Item>
                    <List.Item>Realtime platform-specific triggers (Reddit)</List.Item>
                    <List.Item>Built for scaling operations</List.Item>
                  </List>
                </Stack>
              </Group>
            </Stack>
          </Card>

          {/* Why Business Automations are Max-Only */}
          <Card shadow="sm" padding="lg" radius="lg" bg="dark.7" withBorder>
            <Stack spacing="md">
              <Title order={3} ta="center">
                Why Are Some Automations Business-Only?
              </Title>

              <Text color="dimmed" ta="center" size="md">
                Advanced features like Reddit monitoring are restricted to Max plans to prevent spam
                and abuse. This ensures only verified businesses with established practices use
                these powerful tools responsibly, protecting both our users and the platforms we
                integrate with.
              </Text>
            </Stack>
          </Card>

          {/* Call to Action */}
          {isBillingEnabled() && (
            <Box ta="center">
              <Text size="sm" color="dimmed">
                Ready for business automations?{' '}
                <Anchor component={Link} href={ROUTES.pricing}>
                  Upgrade to Max plan
                </Anchor>
              </Text>
            </Box>
          )}
        </Stack>
      </Layout>
    </>
  );
}
