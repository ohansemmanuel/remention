import {
  Box,
  rem,
  Text,
  Stack,
  Space,
  ScrollArea,
  Container,
  useMantineTheme,
  getBreakpointValue,
} from '@mantine/core';
import { ReactNode } from 'react';
import { useMediaQuery } from '@mantine/hooks';

import { MotionBox } from '@app/ui-lib/components/MotionBox';

import { ScrollVideo } from './ScrollVideo';
import { SectionHeading } from './SectionHeading';

type ShowcaseItem = {
  title: string;
  description: string;
};

type Props = {
  title: string;
  subtitle: ReactNode;
  videoUrl: string;
  items: ShowcaseItem[];
};

export function Showcase({ title, subtitle, videoUrl, items }: Props) {
  const theme = useMantineTheme();
  const sm = getBreakpointValue(theme.breakpoints.sm);
  const isMobileViewport = useMediaQuery(`(max-width: ${rem(sm)})`);

  return (
    <Container size="xl" py="xl">
      <Stack spacing="xl" align="flex-start">
        <SectionHeading title={title} subtitle="" />

        {typeof subtitle === 'string' ? (
          <Text
            sx={(t) => ({
              opacity: 0.6,
              width: '100%',
              fontSize: rem(22),
              textAlign: 'start',

              [t.fn.smallerThan('md')]: {
                fontSize: rem(18),
              },
            })}
            mx="auto"
          >
            {subtitle}
          </Text>
        ) : (
          subtitle
        )}

        <Space h="md" />

        <Box
          sx={{
            display: 'flex',
            gap: theme.spacing.xl,
            flexDirection: isMobileViewport ? 'column' : 'row',
          }}
        >
          <Box
            maw="100vw"
            sx={{
              flex: isMobileViewport ? '1' : '1 1 80%',
              minWidth: isMobileViewport ? '100%' : '45%',
            }}
          >
            <ScrollVideo url={videoUrl} />
          </Box>

          <ScrollArea
            w={isMobileViewport ? '90vw' : 'auto'}
            h={isMobileViewport ? rem(300) : 'auto'}
            type={isMobileViewport ? 'scroll' : 'never'}
            sx={{
              flex: isMobileViewport ? '1' : '1 1 50%',
            }}
          >
            <Stack
              spacing="xs"
              sx={{
                flexDirection: isMobileViewport ? 'row' : 'column',
                flexWrap: 'nowrap',
                gap: theme.spacing.md,
              }}
            >
              {items.map((item, index) => (
                <MotionBox
                  key={index}
                  p="xl"
                  sx={(t) => ({
                    flexShrink: 0,
                    borderRadius: t.radius.md,
                    '&:hover': !isMobileViewport && {
                      transform: 'scale(1.02)',
                    },
                    transition: 'all 0.2s ease',
                    width: isMobileViewport ? '70vw' : '100%',
                  })}
                  whileHover={!isMobileViewport ? { scale: 1.02 } : undefined}
                >
                  <Text size="lg" fw={600} mb="xs">
                    {item.title}
                  </Text>
                  <Text size="md" c="dimmed">
                    {item.description}
                  </Text>
                </MotionBox>
              ))}
            </Stack>
          </ScrollArea>
        </Box>
      </Stack>
    </Container>
  );
}
