import {
  Group,
  Stack,
  Tooltip,
  ActionIcon,
  useMantineTheme,
  SegmentedControl,
} from '@mantine/core';
import React, { useState } from 'react';
import { useDisclosure } from '@mantine/hooks';
import { IconHomeBolt, IconLockPlus } from '@tabler/icons-react';

import { assertNever } from '@app/utils/assertNever';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { INITIAL_GUARDRAIL_SYSTEM_PROMPT } from '@app/domains/Automations/Automation.constants/guardrail';

import { GuardrailData } from './types';
import { GatekeeperUnlockModal } from './GatekeeperUnlockModal';

type Props = {
  id: string;
  data: GuardrailData;
  updateNodeData: (nodeId: string, newData: GuardrailData) => void;
};

export const GuardrailNodeContent = ({ id, data, updateNodeData }: Props) => {
  const [activeTab, setActiveTab] = useState<'prompt' | 'systemPrompt'>('prompt');

  const theme = useMantineTheme();

  const [isSystemPromptLocked, setIsSystemPromptLocked] = useState(
    data.customSystemPrompt ? false : true
  );
  const [unlockModalOpened, { open: openUnlockModal, close: closeUnlockModal }] =
    useDisclosure(false);

  const handlePromptChange = (newPrompt: string) => {
    updateNodeData(id, { ...data, prompt: newPrompt });
  };

  const handleSystemPromptChange = (newSystemPrompt: string) => {
    updateNodeData(id, { ...data, customSystemPrompt: newSystemPrompt });
  };

  const handleUnlockSystemPrompt = () => {
    setIsSystemPromptLocked(false);

    updateNodeData(id, {
      ...data,
      customSystemPrompt: INITIAL_GUARDRAIL_SYSTEM_PROMPT,
    });
  };

  const handleResetSystemPrompt = () => {
    setIsSystemPromptLocked(true);
    updateNodeData(id, {
      ...data,
      customSystemPrompt: undefined,
    });
  };

  const isProcessingNode =
    data.runState?.status === 'loading' || data.runState?.status === 'paused';

  const currentSystemPrompt = isSystemPromptLocked
    ? INITIAL_GUARDRAIL_SYSTEM_PROMPT
    : data.customSystemPrompt ?? '';

  return (
    <Stack spacing={0}>
      <Group position="apart">
        <Group>
          <SegmentedControl
            size="sm"
            radius="xl"
            data={[
              { label: 'Prompt', value: 'prompt' },
              { label: 'System', value: 'systemPrompt' },
            ]}
            value={activeTab}
            onChange={(value: 'prompt' | 'systemPrompt') => setActiveTab(value)}
            sx={(t) => ({
              border: 0,
              background: t.colors.dark[7],
            })}
            disabled={isProcessingNode}
          />
        </Group>

        {activeTab === 'systemPrompt' &&
          (isSystemPromptLocked ? (
            <Tooltip
              withArrow
              color="dark.6"
              position="top"
              label="Click to unlock and edit system prompt"
            >
              <ActionIcon
                size="sm"
                variant="subtle"
                className="nowheel nodrag"
                onClick={openUnlockModal}
                disabled={isProcessingNode}
              >
                <IconLockPlus size={18} color={theme.colors.gray[6]} />
              </ActionIcon>
            </Tooltip>
          ) : (
            <Tooltip
              withArrow
              color="dark.6"
              position="top"
              label="Reset and lock default system prompt"
            >
              <ActionIcon
                size="sm"
                variant="subtle"
                className="nowheel nodrag"
                disabled={isProcessingNode}
                onClick={handleResetSystemPrompt}
              >
                <IconHomeBolt size={18} color={theme.colors.gray[6]} />
              </ActionIcon>
            </Tooltip>
          ))}
      </Group>

      <FadeIn key={activeTab}>
        {(() => {
          switch (activeTab) {
            case 'prompt':
              return (
                <Textarea
                  autosize
                  size="sm"
                  minRows={8}
                  maxRows={8}
                  inputProps={{
                    border: 0,
                  }}
                  className="nowheel nodrag"
                  placeholder="The post must be ..."
                  value={data.prompt}
                  onChange={(e) => {
                    if (!isProcessingNode) {
                      handlePromptChange(e.currentTarget.value);
                    }
                  }}
                />
              );

            case 'systemPrompt':
              return (
                <Textarea
                  autosize
                  size="sm"
                  minRows={8}
                  maxRows={8}
                  inputProps={{
                    border: 0,
                  }}
                  className="nowheel nodrag"
                  placeholder={
                    !isSystemPromptLocked
                      ? 'Customize your guardrail system prompt. Be careful to maintain safety standards.'
                      : 'This system prompt is locked for safety. Click unlock to edit.'
                  }
                  value={currentSystemPrompt}
                  readOnly={isSystemPromptLocked}
                  onChange={(e) => {
                    if (!isSystemPromptLocked && !isProcessingNode) {
                      handleSystemPromptChange(e.currentTarget.value);
                    }
                  }}
                />
              );

            default:
              return assertNever(activeTab);
          }
        })()}
      </FadeIn>

      <GatekeeperUnlockModal
        opened={unlockModalOpened}
        onClose={closeUnlockModal}
        onConfirm={handleUnlockSystemPrompt}
      />
    </Stack>
  );
};
