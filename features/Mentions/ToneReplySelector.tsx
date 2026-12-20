import { Group, Skeleton, useMantineTheme } from '@mantine/core';

import { assertNever } from '@app/utils/assertNever';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Select } from '@app/ui-lib/components/Select';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { TONE_PRESETS } from '@app/domains/CustomTone/CustomTone.constants';
import { TonePreset } from '@app/domains/CustomTone/CustomTone.types/TonePreset';
import { useCustomTones } from '@app/domains/CustomTone/CustomTone.api/useCustomTones';

type ToneReplySelectorProps = {
  selectedTone: string | null;
  onToneSelect: (tone: TonePreset) => void;
  onCreateCustomTone: () => void;
  projectId: ProjectId;
};

export const ToneReplySelector = ({
  projectId,
  selectedTone,
  onToneSelect,
  onCreateCustomTone,
}: ToneReplySelectorProps) => {
  const theme = useMantineTheme();
  const query = useCustomTones(projectId);

  switch (query.status) {
    case 'idle':
    case 'loading':
      return (
        <Group>
          <Skeleton ml="auto" height={32} width={100} />
        </Group>
      );

    case 'error':
      return null;

    case 'success':
      return (
        <FadeIn>
          <Group>
            <Select
              ml="auto"
              size="md"
              value={selectedTone}
              maxDropdownHeight={300}
              onChange={(value) => {
                if (value === 'custom') {
                  onCreateCustomTone();
                } else {
                  onToneSelect?.(value as TonePreset);
                }
              }}
              data={[
                ...TONE_PRESETS.map((tone) => ({
                  value: tone.tone,
                  label: `${tone.icon} ${tone.label}`,
                  group: 'Preset Tones',
                })),
                ...query.data.data.map((customTone) => ({
                  value: customTone.id,
                  label: customTone.name,
                  group: 'Custom Tones',
                })),
                /**
                 * This is a placeholder for creating a new custom tone
                 * It must be handled in the onChange handler
                 */
                {
                  value: 'custom',
                  label: '+ Custom tone',
                },
              ]}
              placeholder="Select tone"
              inputStyles={{
                border: 'none',
                fontWeight: 500,
                fontSize: '0.9rem',
                textAlign: 'right',
                background: 'transparent',
              }}
              itemStyles={{
                fontSize: '0.9rem',
              }}
              dropdownStyles={{
                '.mantine-Select-item': {
                  '&:last-child': {
                    fontWeight: 500,
                    color: theme.colors.pink[6] + ' !important',
                  },
                },
              }}
            />
          </Group>
        </FadeIn>
      );

    default:
      return assertNever(query);
  }
};
