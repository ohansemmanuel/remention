import { Box, Space, Anchor, Button, Container, Accordion, Center, Text } from '@mantine/core';
import { DEMO_SCHEDULE_LINK } from '@app/constants/brand';

import { SectionHeading } from './SectionHeading';

export default function FAQ({ qa }: { qa: { question: string; answer: string }[] }) {
  const mih = '50vh';

  return (
    <Container size="xl" py="10vh">
      <Box mih={mih}>
        <Center>
          <SectionHeading title="Frequently Asked Questions" subtitle="" />
        </Center>

        <Space h="xl" />
        <Space h="xl" />
        <Space h="xl" />

        <Container size="md">
          <Accordion>
            {qa.map(({ question, answer }, index) => (
              <Accordion.Item value={index.toString()} key={index}>
                <Accordion.Control>{question}</Accordion.Control>
                <Accordion.Panel>{answer}</Accordion.Panel>
              </Accordion.Item>
            ))}
          </Accordion>
        </Container>

        {DEMO_SCHEDULE_LINK && (
          <>
            <Space h="xl" />
            <Space h="xl" />

            <Text ta="center" mb="xl">
              Got more questions?
            </Text>

            <Anchor
              sx={{
                display: 'block',
              }}
              mx="auto"
              target="_blank"
              align="center"
              rel="noopener noreferrer"
              href={DEMO_SCHEDULE_LINK}
            >
              <Button size="lg" aria-label="Schedule a product demonstration">
                Schedule a demo
              </Button>
            </Anchor>
          </>
        )}
      </Box>
    </Container>
  );
}
