import { ScrollArea } from '@mantine/core';

import {
  Space,
  Stack,
  Text,
  Title,
  Paper,
  Card,
  Image,
  List,
  Button,
  useMantineTheme,
} from '@mantine/core';

import { ASSETS_BASE_URL } from '@app/constants/app';
import { Popup } from '@app/ui-lib/components/Popup';

type OnboardingMessagePopupProps = {
  isOpen: boolean;
  onClose: () => void;
  onGetStarted: () => void;
};

export const OnboardingMessagePopup = ({
  isOpen,
  onClose,
  onGetStarted,
}: OnboardingMessagePopupProps) => {
  const mantineTheme = useMantineTheme();

  return (
    <Popup isOpen={isOpen} onClose={onClose}>
      <Space h="md" />
      <Popup.Body>
        <ScrollArea h={500} type="always" pr="sm" m={0}>
          <Stack spacing="md">
            <video
              autoPlay
              loop
              muted
              preload="auto"
              playsInline
              poster={`${ASSETS_BASE_URL}/remention/videos/talk_about_you.png`}
              style={{
                width: '100%',
                display: 'block',
                maxWidth: '100%',
                borderRadius: mantineTheme.radius.lg,
              }}
            >
              <source
                src={`${ASSETS_BASE_URL}/remention/videos/talk_about_you.mp4`}
                type="video/mp4"
              />
            </video>

            <Paper p="md">
              <Stack spacing={2}>
                <Title order={5} color="pink.5">
                  Vast opportunities
                </Title>
                <Text size="sm">
                  Discover untapped opportunities to showcase your products through AI-powered
                  conversation monitoring
                </Text>
              </Stack>
            </Paper>

            <Card p="md">
              <Card.Section>
                <Image
                  src={`${ASSETS_BASE_URL}/remention/images/time.jpg`}
                  height={120}
                  alt="Time savings"
                />
              </Card.Section>
              <Stack spacing={2} mt="md">
                <Title order={5} color="pink.5">
                  Save over 40 hours per week{' '}
                </Title>
                <Text size="sm">
                  We help you identify the perfect moments to join discussions naturally and
                  meaningfully across social platforms - without the manual labour
                </Text>
              </Stack>
            </Card>

            <Card p="md">
              <Card.Section>
                <Image
                  src={`${ASSETS_BASE_URL}/remention/images/steps.jpg`}
                  height={120}
                  alt="Steps"
                />
              </Card.Section>
              <Stack spacing={2} mt="md">
                <Title order={5} color="pink.5">
                  It only takes 3 steps
                </Title>
                <Text size="sm">Get started in a few easy steps:</Text>
                <List size="sm">
                  <List.Item>Create your account ✅</List.Item>
                  <List.Item>Create your first project 🚀</List.Item>
                  <List.Item>Track your keywords 🔍</List.Item>
                </List>
              </Stack>
            </Card>

            <Card p="md">
              <Card.Section>
                <Image
                  src={`${ASSETS_BASE_URL}/remention/images/luxury.jpg`}
                  height={120}
                  alt="Steps"
                />
              </Card.Section>
              <Stack spacing={2} mt="md">
                <Title order={5} color="pink.5">
                  Get more revenue
                </Title>
                <Text size="sm">
                  AI-powered contextual replies help you engage naturally in discussions, boosting
                  brand visibility and revenue
                </Text>
              </Stack>
            </Card>
          </Stack>
        </ScrollArea>

        <Space h="md" />

        <Button
          onClick={() => {
            onClose();
            onGetStarted();
          }}
          fullWidth
        >
          Get started
        </Button>
      </Popup.Body>
    </Popup>
  );
};
