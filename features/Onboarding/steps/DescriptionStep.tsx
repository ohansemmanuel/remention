import {
  Box,
  Text,
  Title,
  Group,
  Space,
  Stack,
  Center,
  Loader,
  Button,
  ActionIcon,
} from '@mantine/core';
import { UseQueryResult } from 'react-query';
import { UseFormReturnType } from '@mantine/form';
import { IconArrowLeft } from '@tabler/icons-react';

import { LIST_VARIANT } from '@app/constants/motion';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { ExpandableTextarea } from '@app/ui-lib/components/ExpandableTextarea';

import { SuggestedMetadataResponse } from '@app/domains/Project/Project.api/getSuggestedMetadata';

import type { OnboardingFormValues } from '../types';
import { useProgressiveText } from '../useProgressiveText';

type Props = {
  form: UseFormReturnType<OnboardingFormValues>;
  metadataQuery: UseQueryResult<SuggestedMetadataResponse>;
  onNext: () => void;
  onPrevious: () => void;
};

const ANALYZING_MESSAGES = [
  'Analyzing your website...',
  'Reading your landing page...',
  'Understanding your product...',
  'Generating a description...',
  'Suggesting keywords...',
  'Almost there...',
];

export const DescriptionStep = ({ form, metadataQuery, onNext, onPrevious }: Props) => {
  const loadingText = useProgressiveText(ANALYZING_MESSAGES, 2500);

  const handleContinue = () => {
    const titleError = form.values.title.length < 3 ? 'Title must be at least 3 characters' : null;
    const descError =
      form.values.description.length < 10
        ? 'Please add at least 10 characters so our AI understands your business'
        : null;

    form.setFieldError('title', titleError);
    form.setFieldError('description', descError);

    if (titleError || descError) return;
    onNext();
  };

  if (metadataQuery.status === 'loading' || metadataQuery.status === 'idle') {
    return (
      <Center h="100%">
        <FadeIn>
          <Stack align="center" spacing="md">
            <Space h="xl" />
            <Loader size="xl" />
            <Text size="sm" color="dimmed" key={loadingText}>
              {loadingText}
            </Text>
          </Stack>
        </FadeIn>
      </Center>
    );
  }

  return (
    <MotionStack initial="hidden" animate="visible" variants={LIST_VARIANT.parent} spacing="lg">
      <MotionBox variants={LIST_VARIANT.child}>
        <MotionBox variants={LIST_VARIANT.child} mb="xl">
          <ActionIcon
            ml={-5}
            onClick={onPrevious}
            sx={() => ({
              opacity: 0.7,
              ':hover': {
                opacity: 1,
              },
            })}
          >
            <IconArrowLeft size="20" />
          </ActionIcon>
        </MotionBox>

        <Group spacing="xs">
          <Title order={2} size="h2">
            Describe your business
          </Title>
        </Group>

        <Space h={4} />
        <Text size="sm" color="dimmed">
          We pulled a description from your website. Review and refine it so our agents know exactly
          who you are and what you offer
        </Text>
      </MotionBox>

      <MotionBox variants={LIST_VARIANT.child}>
        <Box
          my="sm"
          p="sm"
          sx={(t) => ({
            borderRadius: t.radius.lg,
            border: `1px solid ${t.colors.dark[5]}`,
          })}
        >
          <Text size="xs" color="pink.5" fw={600} mb={4}>
            <span role="img" aria-label="Light bulb">
              💡
            </span>{' '}
            Tip: A great description covers ...
          </Text>
          <Text size="xs" color="dimmed">
            Who you help, what problem you solve, how you solve it, and what makes you different
          </Text>
        </Box>
      </MotionBox>

      <MotionBox variants={LIST_VARIANT.child}>
        <ExpandableTextarea
          required
          autosize
          minRows={8}
          maxRows={12}
          label="Description"
          inputProps={{ borderRadius: 8 }}
          placeholder="We help [target audience] solve [problem] by [solution]. Unlike [competitors], we [differentiator]."
          popupTitle="Edit description"
          popupDescription="The more detail you provide, the better Remention agents can find and engage with relevant conversations"
          {...form.getInputProps('description')}
        />
      </MotionBox>

      <Space h="xl" />
      <Space h="xl" />

      <MotionBox variants={LIST_VARIANT.child}>
        <Button fullWidth onClick={handleContinue}>
          Continue
        </Button>
      </MotionBox>
    </MotionStack>
  );
};
