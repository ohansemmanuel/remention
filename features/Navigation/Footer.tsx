import { BrandYoutube } from 'tabler-icons-react';
import { Container, Flex, Box, Text, Title, Anchor, Stack, Group, Space } from '@mantine/core';

import { APP_NAME } from '@app/constants/app';
import { SOCIAL_LINKS } from '@app/constants/brand';
import { Logo } from '@app/ui-lib/components/Layout';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { PlatformAvatar } from '@app/domains/Mention/Mention.components/PlatformAvatar';

export default function Footer() {
  return (
    <Box
      component="footer"
      sx={(t) => ({
        paddingTop: '10vh',
        borderTop: `1px solid ${t.colors.dark[7]}`,
        background: t.colors.dark[9],
      })}
    >
      <Container size="xl">
        <Flex
          gap="xl"
          justify="space-between"
          align="flex-start"
          direction={{ base: 'column', sm: 'row' }}
        >
          <Box maw={400}>
            <Box mb="xl" w={130}>
              <Logo />
            </Box>
            <Text size="sm" c="dimmed" mb="lg">
              We're building a better way to find customers online.
            </Text>
            <Text size="sm" c="dimmed">
              © {new Date().getFullYear()} {APP_NAME}. All rights reserved.
            </Text>
          </Box>

          <Group spacing={60} grow align="flex-start">
            <Stack spacing="md">
              <Title order={3} size="sm">
                Links
              </Title>
              <Stack spacing="xs">
                <Anchor href="/" size="sm" c="dimmed">
                  Home
                </Anchor>
                {isBillingEnabled() && (
                  <Anchor href="/pricing" size="sm" c="dimmed">
                    Pricing
                  </Anchor>
                )}
                <Anchor href="/signup" size="sm" c="dimmed">
                  Get Started
                </Anchor>
              </Stack>
            </Stack>

            <Stack spacing="md">
              <Title order={3} size="sm" style={{ whiteSpace: 'nowrap' }}>
                Company
              </Title>
              <Stack spacing="xs">
                <Anchor
                  href="/privacy-policy"
                  size="sm"
                  c="dimmed"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Privacy Policy
                </Anchor>
                <Anchor
                  href="/terms-of-service"
                  size="sm"
                  c="dimmed"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  Terms of Service
                </Anchor>
              </Stack>
            </Stack>

            {(SOCIAL_LINKS.x || SOCIAL_LINKS.youtube) && (
              <Stack spacing="md">
                <Title order={3} size="sm">
                  Social
                </Title>
                <Stack spacing="xs">
                  {SOCIAL_LINKS.x && (
                    <Group spacing="xs">
                      <PlatformAvatar platform="x" size={16} />
                      <Anchor href={SOCIAL_LINKS.x} target="_blank" size="sm" c="dimmed">
                        Twitter
                      </Anchor>
                    </Group>
                  )}
                  {SOCIAL_LINKS.youtube && (
                    <Group spacing="xs">
                      <BrandYoutube size={16} color="#FF0000" />
                      <Anchor href={SOCIAL_LINKS.youtube} target="_blank" size="sm" c="dimmed">
                        Youtube
                      </Anchor>
                    </Group>
                  )}
                </Stack>
              </Stack>
            )}
          </Group>
        </Flex>

        <Space h="xl" />
      </Container>
    </Box>
  );
}
