import { useHover } from '@mantine/hooks';
import { Box, rem, Space } from '@mantine/core';
import { IconShieldCheck } from '@tabler/icons-react';

import { RunState } from '../RunState';
import { NodeContainer } from '../NodeContainer';

import { GuardrailData } from './types';
import { GuardrailNodeMenu } from './GuardrailNodeMenu';
import { GuardrailNodeContent } from './GuardrailNodeContent';

type GuardrailNodeProps = {
  id: string;
  data: GuardrailData;
  selected?: boolean;
  updateNodeData: (nodeId: string, newData: GuardrailData) => void;
  deleteNode: (nodeId: string) => void;
};

export const GuardrailNode = ({
  id,
  data,
  deleteNode,
  updateNodeData,
  selected = false,
}: GuardrailNodeProps) => {
  const { hovered, ref } = useHover();

  const isProcessingNode = data.runState?.status === 'loading';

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
          title="Gatekeeper"
          loading={isProcessingNode}
          description="Cancel workflow if specified conditions aren't met"
          avatar={<IconShieldCheck size={rem(30)} />}
        >
          <GuardrailNodeMenu
            id={id}
            selected={selected}
            deleteNode={deleteNode}
            show={selected && !isProcessingNode}
          />

          <GuardrailNodeContent id={id} data={data} updateNodeData={updateNodeData} />
        </NodeContainer>
      </Box>

      <Space h="sm" />

      <RunState data={data} nodeId={id} />
    </>
  );
};
