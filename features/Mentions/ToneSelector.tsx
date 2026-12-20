import {
  Box,
  Text,
  Stack,
  Space,
  Button,
  Group,
  Center,
  ActionIcon,
  ScrollArea,
  SegmentedControl,
  Tooltip,
} from '@mantine/core';
import { useState } from 'react';
import { useMutation, useQueryClient } from 'react-query';
import { showNotification } from '@mantine/notifications';
import { IconPlus, IconPencil, IconTrash } from '@tabler/icons-react';

import { Item } from '@app/ui-lib/components/Item';
import { LIST_VARIANT } from '@app/constants/motion';
import { Popup } from '@app/ui-lib/components/Popup';
import { assertNever } from '@app/utils/assertNever';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { Error as ErrorUI } from '@app/ui-lib/components/Error';
import { MotionButton } from '@app/ui-lib/components/MotionButton';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { RiveEmptyState } from '@app/ui-lib/components/Rive/RiveEmptyState';
import { TONE_PRESETS } from '@app/domains/CustomTone/CustomTone.constants';
import { TonePreset } from '@app/domains/CustomTone/CustomTone.types/TonePreset';
import { CustomTone } from '@app/domains/CustomTone/CustomTone.types/CustomTone';
import { useCustomTones } from '@app/domains/CustomTone/CustomTone.api/useCustomTones';
import { CustomToneId } from '@app/domains/CustomTone/CustomTone.types/CustomToneId';
import { deleteCustomTone } from '@app/domains/CustomTone/CustomTone.api/deleteCustomTone';
import { getCustomTonesQueryKey } from '@app/domains/CustomTone/CustomTone.api/getCustomTones';

type TonePillProps =
  | {
      tone: string;
      isActive: boolean;
      disabled?: boolean;
      onClick: (tone: string) => void;
    }
  | {
      tone: {
        id: CustomToneId;
        name: string;
      };
      disabled?: boolean;
      loading: boolean;
      isActive: boolean;
      onClick: (tone: string) => void;
      onEdit: () => void;
      onDelete: () => void;
    };

const TonePill = ({ tone, isActive, disabled, onClick, ...restProps }: TonePillProps) => {
  const option = TONE_PRESETS.find((opt) => opt.tone === tone);

  if (!option && typeof tone === 'string') return null;

  const isCustomTone = typeof tone === 'object';

  return (
    <Group spacing="xs" noWrap>
      <Button
        size="md"
        radius="xl"
        disabled={disabled}
        variant={isActive ? 'filled' : 'light'}
        color={isActive ? 'pink' : 'gray'}
        onClick={() => {
          if (isCustomTone) {
            onClick(tone.id);
          } else {
            onClick(tone);
          }
        }}
        leftIcon={!isCustomTone && <Text size="lg">{option?.icon}</Text>}
        sx={() => ({
          transition: 'all 0.2s ease',
          transform: isActive ? 'scale(1.05) translateX(4px)' : 'scale(1)',
          '&:hover': {
            transform: 'scale(1.05) translateX(4px)',
          },
        })}
      >
        {isCustomTone ? tone.name : option?.label}
      </Button>

      {typeof tone === 'object' && 'onEdit' in restProps && 'onDelete' in restProps && (
        <Group spacing={4} ml="auto">
          <ActionIcon size="lg" variant="light" disabled={disabled} onClick={restProps.onEdit}>
            <IconPencil size={16} />
          </ActionIcon>
          <ActionIcon
            size="lg"
            color="red"
            variant="light"
            loading={restProps.loading}
            onClick={restProps.onDelete}
            disabled={disabled || isActive}
          >
            <IconTrash size={16} />
          </ActionIcon>
        </Group>
      )}
    </Group>
  );
};

type ToneSelectorProps = {
  isOpen: boolean;
  projectId: ProjectId;
  onClose: () => void;
  selectedTone: TonePreset | CustomToneId;
  onCreateCustomTone: () => void;
  onEditCustomTone: (tone: CustomTone) => void;
  onToneSelect: (tone: TonePreset | CustomToneId) => void;
};

type ToneMode = 'preset' | 'custom';

export const ToneSelector = ({
  isOpen,
  onClose,
  projectId,
  selectedTone,
  onToneSelect,
  onCreateCustomTone,
  onEditCustomTone,
}: ToneSelectorProps) => {
  const query = useCustomTones(projectId);
  const queryClient = useQueryClient();

  const deleteMutation = useMutation(deleteCustomTone, {
    onSuccess: () => {
      queryClient.invalidateQueries(getCustomTonesQueryKey([projectId]));

      showNotification({
        color: 'green',
        title: 'Tone deleted',
        message: 'Custom tone successfully deleted',
      });
    },
    onError: (error) => {
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete custom tone';

      showNotification({
        color: 'red',
        title: 'Something went wrong',
        message: errorMessage,
      });
    },
  });

  const [mode, setMode] = useState<ToneMode>('preset');

  return (
    <Popup isOpen={isOpen} onClose={onClose} size="md">
      <Popup.Header>Reply Tone</Popup.Header>
      <Popup.Description>Choose how you want your reply to sound</Popup.Description>

      <Popup.Body>
        {(() => {
          switch (mode) {
            case 'preset':
              return (
                <MotionStack
                  my="xl"
                  key="preset"
                  spacing="md"
                  initial="hidden"
                  animate="visible"
                  variants={LIST_VARIANT.parent}
                >
                  {TONE_PRESETS.map((option) => (
                    <MotionBox key={option.tone} variants={LIST_VARIANT.child}>
                      <TonePill
                        tone={option.tone}
                        isActive={selectedTone === option.tone}
                        onClick={(tone) => {
                          onToneSelect(tone as TonePreset);
                          onClose();
                        }}
                      />
                      <Text size="sm" color="dimmed" mt={4}>
                        {option.description}
                      </Text>
                    </MotionBox>
                  ))}

                  <Space h="xs" />
                </MotionStack>
              );

            case 'custom':
              return (
                <>
                  {(() => {
                    switch (query.status) {
                      case 'idle':
                      case 'loading':
                        return <Item.Loading />;

                      case 'error':
                        return (
                          <ErrorUI label="Could not load custom tones" retry={query.refetch} />
                        );

                      case 'success':
                        return query.data.data.length > 0 ? (
                          <>
                            <ScrollArea.Autosize mah={350}>
                              <MotionStack
                                mt="xl"
                                key="custom"
                                spacing="md"
                                initial="hidden"
                                animate="visible"
                                variants={LIST_VARIANT.parent}
                              >
                                {query.data.data.map((customTone) => (
                                  <MotionBox key={customTone.id} variants={LIST_VARIANT.child}>
                                    <TonePill
                                      tone={customTone}
                                      key={customTone.id}
                                      loading={
                                        deleteMutation.isLoading &&
                                        deleteMutation.variables?.id === customTone.id
                                      }
                                      disabled={deleteMutation.isLoading}
                                      isActive={selectedTone === customTone.id}
                                      onClick={() => {
                                        onToneSelect(customTone.id);
                                        onClose();
                                      }}
                                      onEdit={() => {
                                        onClose();
                                        onEditCustomTone(customTone);
                                      }}
                                      onDelete={() => {
                                        deleteMutation.mutate({
                                          id: customTone.id,
                                          projectId,
                                        });
                                      }}
                                    />
                                  </MotionBox>
                                ))}

                                <MotionBox variants={LIST_VARIANT.child}>
                                  <ActionIcon
                                    mt="xl"
                                    mx="auto"
                                    variant="light"
                                    size="lg"
                                    aria-label="Create custom style"
                                    onClick={() => {
                                      onClose();
                                      onCreateCustomTone();
                                    }}
                                  >
                                    <IconPlus size={16} />
                                  </ActionIcon>
                                  <Text size="sm" color="dimmed" ta="center" mt="xs">
                                    Add tone
                                  </Text>
                                </MotionBox>
                              </MotionStack>

                              <Space h="xl" />
                              <Space h="xl" />
                            </ScrollArea.Autosize>
                          </>
                        ) : (
                          <Stack mih={320} justify="center" align="center">
                            <Box w={250} h={130}>
                              <RiveEmptyState animation="list_details" />
                            </Box>

                            <FadeIn delay={0.5} mt="xl">
                              <Stack>
                                <Text color="dimmed" size="sm" ta="center">
                                  No custom styles created
                                </Text>
                                <MotionButton
                                  variants={LIST_VARIANT.child}
                                  onClick={() => {
                                    onClose();
                                    onCreateCustomTone();
                                  }}
                                  leftIcon={<IconPlus size={16} />}
                                >
                                  Create custom style
                                </MotionButton>
                              </Stack>
                            </FadeIn>
                          </Stack>
                        );

                      default:
                        return assertNever(query);
                    }
                  })()}
                </>
              );

            default:
              return assertNever(mode);
          }
        })()}

        <Center>
          <Box>
            <SegmentedControl
              value={mode}
              transitionDuration={350}
              onChange={(value: ToneMode) => setMode(value)}
              data={[
                { label: 'Preset', value: 'preset' },
                { label: 'Custom', value: 'custom' },
              ]}
            />
          </Box>
        </Center>
      </Popup.Body>
    </Popup>
  );
};
