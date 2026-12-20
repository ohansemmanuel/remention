import {
  Box,
  Text,
  Title,
  Group,
  Space,
  Button,
  ActionIcon,
  SimpleGrid,
  useMantineTheme,
} from '@mantine/core';
import { UseFormReturnType } from '@mantine/form';
import { IconArrowLeft } from '@tabler/icons-react';

import { LIST_VARIANT } from '@app/constants/motion';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { TONE_PRESETS } from '@app/domains/CustomTone/CustomTone.constants';
import { MotionUnstyledButton } from '@app/ui-lib/components/MotionUnstyledButton';
import { ExpandableTextarea } from '@app/ui-lib/components/ExpandableTextarea';

import type { OnboardingFormValues } from '../types';

type Props = {
  form: UseFormReturnType<OnboardingFormValues>;
  isCreating: boolean;
  onSubmit: () => void;
  onPrevious: () => void;
};

export const ReplyStyleStep = ({ form, isCreating, onSubmit, onPrevious }: Props) => {
  const theme = useMantineTheme();

  return (
    <MotionStack initial="hidden" animate="visible" variants={LIST_VARIANT.parent} spacing="xl">
      <MotionBox variants={LIST_VARIANT.child}>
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

      <MotionBox variants={LIST_VARIANT.child}>
        <Title order={2} size="h2">
          Set your Reply style
        </Title>
        <Space h={4} />
        <Text size="sm" color="dimmed">
          Choose a default tone for your AI agents' replies. You can always adjust these later in
          your settings or add custom instructions per reply later
        </Text>
      </MotionBox>

      <MotionBox variants={LIST_VARIANT.child} mt="xl">
        <Text mb="xs" size="sm" fw={500} color="dimmed">
          Preferred tone
        </Text>
        <SimpleGrid cols={2} spacing="sm">
          {TONE_PRESETS.map((preset) => {
            const isSelected = form.values.tone === preset.tone;

            return (
              <MotionUnstyledButton
                key={preset.tone}
                whileTap={{ scale: 0.97 }}
                onClick={() => form.setFieldValue('tone', isSelected ? '' : preset.tone)}
                sx={{ width: '100%' }}
              >
                <Box
                  sx={{
                    height: 80,
                    display: 'flex',
                    alignItems: 'center',
                    padding: theme.spacing.md,
                    borderRadius: theme.radius.lg,
                    border: `1px solid ${isSelected ? theme.colors.pink[7] : theme.colors.dark[5]}`,
                    background: isSelected ? theme.colors.dark[7] : theme.colors.dark[8],
                    transition: 'border-color 0.15s ease, background 0.15s ease',
                  }}
                >
                  <Group spacing="sm" noWrap>
                    <Text size="xl">{preset.icon}</Text>
                    <Box>
                      <Text size="sm" fw={500}>
                        {preset.label}
                      </Text>
                      <Text size="xs" color="dimmed" lineClamp={1}>
                        {preset.description}
                      </Text>
                    </Box>
                  </Group>
                </Box>
              </MotionUnstyledButton>
            );
          })}
        </SimpleGrid>
      </MotionBox>

      <MotionBox variants={LIST_VARIANT.child} mt="xl">
        <ExpandableTextarea
          minRows={6}
          label="General reply instructions"
          placeholder='Specific rules our AI agents should follow when crafting replies for you e.g., "Always mention our free trial", "Keep replies under 100 words", "Never mention competitor X"'
          popupTitle="Edit reply instructions"
          popupDescription="Specific rules our AI agents should follow when crafting replies for you"
          {...form.getInputProps('replyInstruction')}
        />
      </MotionBox>

      <Space h="xl" />

      <MotionBox variants={LIST_VARIANT.child}>
        <Button fullWidth onClick={onSubmit} loading={isCreating} disabled={isCreating}>
          {isCreating ? 'Launching...' : 'Launch project'}
        </Button>
      </MotionBox>
    </MotionStack>
  );
};
