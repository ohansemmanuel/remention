import { Box, Container, rem, Space, Text, Title } from '@mantine/core';
import { CTA } from './CTA';

export default function TenX() {
  return (
    <Box
      py="10vh"
      px="xl"
      mx="auto"
      maw="95vw"
      mih="20vh"
      sx={(t) => ({
        borderRadius: t.radius.xl,
        background:
          'linear-gradient(rgba(0, 0, 0, 0.7), rgba(0, 0, 0, 0.7)), url(/images/website/hero-bg.webp)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      })}
      mb="10vh"
    >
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
        10X your product&apos;s visibility
      </Title>

      <Space h="xl" />

      <Text
        align="center"
        sx={(t) => ({
          opacity: 0.8,
          fontSize: rem(18),

          [t.fn.smallerThan('md')]: {
            fontSize: rem(14.4),
          },
        })}
        color="dimmed"
        size="xl"
        mx="auto"
      >
        The world is talking online. <br />
        Let Remention help you join the conversation
      </Text>

      <Space h="xl" />
      <Space h="xl" />
      <Space h="xl" />

      <Container size="sm">
        <CTA ctaText="Get more leads tonight" />
      </Container>
    </Box>
  );
}
