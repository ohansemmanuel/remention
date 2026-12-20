import { useHover } from '@mantine/hooks';
import { Box, rem, Space } from '@mantine/core';
import { IconAntenna } from '@tabler/icons-react';

import { RunState } from '../RunState';
import { NodeContainer } from '../NodeContainer';

import { KeywordMentionsTriggerData } from './types';
import { KeywordMentionsTriggerDataLoader } from './KeywordMentionsTriggerDataLoader';

type KeywordMentionsTriggerNodeProps = {
  id: string;
  selected: boolean;
  data: KeywordMentionsTriggerData;
  deleteNode: (nodeId: string) => void;
  updateNodeData: (nodeId: string, newData: KeywordMentionsTriggerData) => void;
};

export const KeywordMentionsTriggerNode = ({
  id,
  data,
  selected,
  deleteNode,
  updateNodeData,
}: KeywordMentionsTriggerNodeProps) => {
  const { hovered, ref } = useHover();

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
          title="Keyword Mentions"
          avatar={<IconAntenna size={rem(30)} />}
          loading={data.runState?.status === 'loading'}
          description="Trigger actions when your keywords are mentioned"
        >
          <KeywordMentionsTriggerDataLoader
            id={id}
            data={data}
            selected={selected}
            deleteNode={deleteNode}
            parentHovered={hovered}
            updateNodeData={updateNodeData}
          />
        </NodeContainer>
      </Box>

      <Space h="sm" />

      <RunState data={data} nodeId={id} />
    </>
  );
};
