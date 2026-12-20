import { useHover } from '@mantine/hooks';
import { IconAB2, IconRobot } from '@tabler/icons-react';
import { Box, rem, Space, Stack, Checkbox, Group, Text, SegmentedControl } from '@mantine/core';

import { assertNever } from '@app/utils/assertNever';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { FeatureNotConfigured } from '@app/domains/Features/Features.components/FeatureNotConfigured';

import { RunState } from '../RunState';
import { NodeContainer } from '../NodeContainer';

import { HumaniserData } from './types';

import { DeleteNode } from '../../DeleteNode';
import { NodeToolbarContainer } from '../../NodeToolbarContainer';

type HumaniserNodeProps = {
  id: string;
  selected: boolean;
  data: HumaniserData;
  deleteNode: (nodeId: string) => void;
  updateNodeData: (nodeId: string, newData: HumaniserData) => void;
};

const HumaniserNodeMenu = ({
  id,
  show,
  deleteNode,
  selected,
}: {
  id: string;
  show: boolean;
  selected: boolean;
  deleteNode: (nodeId: string) => void;
}) => {
  return (
    <NodeToolbarContainer show={show} selected={selected}>
      <DeleteNode handleDelete={() => deleteNode(id)} />
    </NodeToolbarContainer>
  );
};

export const HumaniserNode = ({
  id,
  data,
  selected,
  updateNodeData,
  deleteNode,
}: HumaniserNodeProps) => {
  const { hovered, ref } = useHover();
  const { isEnabled } = useFeatureFlags();
  const isFluidModeConfigured = isEnabled('humaniser');

  const mode = data.mode || 'automatic';
  const isProcessingNode = data.runState?.status === 'loading';

  const manualOptions = data.manualOptions || {
    removeEmojis: true,
    lowercaseAbbreviations: true,
    removeNeedlessPunctuation: true,
  };

  const handleModeChange = (newMode: 'manual' | 'automatic') => {
    if (updateNodeData) {
      updateNodeData(id, {
        ...data,
        mode: newMode,
        manualOptions: newMode === 'manual' ? manualOptions : undefined,
      });
    }
  };

  const handleManualOptionChange = (option: keyof typeof manualOptions, value: boolean) => {
    if (updateNodeData) {
      updateNodeData(id, {
        ...data,
        manualOptions: {
          ...manualOptions,
          [option]: value,
        },
      });
    }
  };

  return (
    <>
      <Box
        opacity={data.runState?.status === 'paused' ? 0.5 : 1}
        sx={{
          transition: 'opacity 300ms ease-in',
        }}
      >
        <NodeContainer
          ref={ref}
          label={data.label}
          hovered={hovered}
          selected={selected}
          title="Humaniser"
          loading={data.runState?.status === 'loading'}
          description="Bypass AI detectors & turn AI text into human-like text"
          avatar={<IconAB2 size={rem(30)} />}
          leftHandleStyles={{
            left: 20,
          }}
          rightHandleStyles={{
            right: 20,
          }}
        >
          <HumaniserNodeMenu
            id={id}
            selected={selected}
            deleteNode={deleteNode}
            show={(hovered || selected) && !isProcessingNode}
          />

          <Stack spacing="sm">
            <Group>
              <Text size="sm" mr="auto" fw={500}>
                Mode:
              </Text>

              <SegmentedControl
                size="sm"
                value={mode}
                className="nowheel nodrag"
                onChange={handleModeChange}
                data={[
                  { label: 'Classic', value: 'manual' },
                  {
                    label: 'Fluid',
                    value: 'automatic',
                    // Still selectable when already chosen, so existing automations stay editable
                    disabled: !isFluidModeConfigured && mode !== 'automatic',
                  },
                ]}
                sx={(t) => ({
                  border: 0,
                  background: t.colors.dark[7],
                })}
              />
            </Group>

            <FadeIn key={mode} pb="xs">
              {(() => {
                switch (mode) {
                  case 'manual':
                    return (
                      <Stack spacing="xs">
                        <Checkbox
                          color="dark.6"
                          label="Remove all emojis"
                          checked={manualOptions.removeEmojis}
                          onChange={(event) =>
                            handleManualOptionChange('removeEmojis', event.currentTarget.checked)
                          }
                        />
                        <Checkbox
                          color="dark.6"
                          label="Remove needless punctuation"
                          checked={manualOptions.removeNeedlessPunctuation}
                          onChange={(event) =>
                            handleManualOptionChange(
                              'removeNeedlessPunctuation',
                              event.currentTarget.checked
                            )
                          }
                        />
                        <Checkbox
                          color="dark.6"
                          label="Lowercase common abbreviations"
                          checked={manualOptions.lowercaseAbbreviations}
                          onChange={(event) =>
                            handleManualOptionChange(
                              'lowercaseAbbreviations',
                              event.currentTarget.checked
                            )
                          }
                        />
                      </Stack>
                    );

                  case 'automatic':
                    if (!isFluidModeConfigured) {
                      return (
                        <Stack spacing={6}>
                          <Text size="sm" color="dimmed">
                            Fluid mode passes text through unchanged on this server. Switch to
                            Classic, or:
                          </Text>
                          <FeatureNotConfigured feature="humaniser" variant="inline" />
                        </Stack>
                      );
                    }

                    return (
                      <Group spacing={4}>
                        <IconRobot size={rem(20)} color="grey" />

                        <Text size="sm" color="dimmed">
                          Use a pre-trained model to humanise your text
                        </Text>
                      </Group>
                    );

                  default:
                    return assertNever(mode);
                }
              })()}
            </FadeIn>
          </Stack>
        </NodeContainer>
      </Box>

      <Space h="sm" />

      <RunState data={data} nodeId={id} />
    </>
  );
};

HumaniserNode.uniqueType = 'action';
