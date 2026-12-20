import React from 'react';
import { IconCheck } from '@tabler/icons-react';
import { Menu, rem, Text, Divider, Skeleton } from '@mantine/core';

import { assertNever } from '@app/utils/assertNever';
import { GentleFade } from '@app/ui-lib/components/GentleFade';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { TONE_PRESETS } from '@app/domains/CustomTone/CustomTone.constants';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { TonePreset } from '@app/domains/CustomTone/CustomTone.types/TonePreset';
import { useCustomTones } from '@app/domains/CustomTone/CustomTone.api/useCustomTones';

type ToneReplySelectorProps = {
  projectId: ProjectId;
  selectedTone: string | null;
  onToneSelect: (tone: TonePreset) => void;
  onCreateCustomTone: () => void;
};

const getToneLabel = (
  selectedTone: string | null,
  customTones: Array<{ id: string; name: string }>
) => {
  if (!selectedTone) return 'Select tone';

  const presetTone = TONE_PRESETS.find((t) => t.tone === selectedTone);
  if (presetTone) {
    return `${presetTone.icon} ${presetTone.label}`;
  }

  const customTone = customTones.find((t) => t.id === selectedTone);
  if (customTone) {
    return customTone.name;
  }

  return 'Select tone';
};

export const ToneReplySelector = ({
  projectId,
  selectedTone,
  onToneSelect,
  onCreateCustomTone,
}: ToneReplySelectorProps) => {
  const query = useCustomTones(projectId);

  const handleToneSelect = (value: string) => {
    if (value === 'custom') {
      onCreateCustomTone();
    } else {
      onToneSelect?.(value as TonePreset);
    }
  };

  switch (query.status) {
    case 'idle':
    case 'loading':
      return <Skeleton height={22} width={60} />;

    case 'error':
      return null;

    case 'success':
      return (
        <Menu
          withinPortal
          transitionProps={{
            transition: 'pop-bottom-right',
          }}
        >
          <Menu.Target>
            <TranslucentButton compact px={10} color="gray">
              <GentleFade key={selectedTone}>
                <Text>{getToneLabel(selectedTone, query.data.data)}</Text>
              </GentleFade>
            </TranslucentButton>
          </Menu.Target>

          <Menu.Dropdown
            p="sm"
            sx={(t) => ({
              minWidth: rem(280),
              boxShadow: t.shadows.xl,
              background: t.colors.dark[8],
              border: `2px solid ${t.colors.dark[7]}`,
            })}
          >
            <Menu.Label>Preset Tones</Menu.Label>
            {TONE_PRESETS.map((preset, index) => (
              <Menu.Item
                {...(index !== 0 && {
                  my: 'xs',
                })}
                key={preset.tone}
                onClick={() => handleToneSelect(preset.tone)}
                {...(selectedTone === preset.tone && {
                  rightSection: <IconCheck size={16} stroke={3} color="white" />,
                })}
                sx={(t) => ({
                  backgroundColor: selectedTone === preset.tone ? t.colors.dark[7] : undefined,
                })}
              >
                <Text size="sm" fw={500}>
                  {preset.icon} {preset.label}
                </Text>
                <Text size={13} color="dimmed">
                  {preset.description}
                </Text>
              </Menu.Item>
            ))}

            {query.data.data.length > 0 && (
              <>
                <Divider my="xs" />
                <Menu.Label>Custom Tones</Menu.Label>
                {query.data.data.map((customTone) => (
                  <Menu.Item
                    my="xs"
                    key={customTone.id}
                    onClick={() => handleToneSelect(customTone.id)}
                    sx={(t) => ({
                      backgroundColor:
                        selectedTone === customTone.id ? t.colors.dark[6] : undefined,
                    })}
                  >
                    <Text size="sm" fw={500}>
                      {customTone.name}
                    </Text>
                  </Menu.Item>
                ))}
              </>
            )}

            <Menu.Item
              onClick={() => handleToneSelect('custom')}
              sx={(t) => ({
                color: t.colors.pink[6],
                fontWeight: 500,
                '&:hover': {
                  backgroundColor: t.fn.rgba(t.colors.pink[6], 0.1),
                },
              })}
            >
              <Text size="sm" fw={500}>
                + Custom tone
              </Text>
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      );

    default:
      return assertNever(query);
  }
};
