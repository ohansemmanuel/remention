import { Box, rem, Space } from '@mantine/core';
import { useHover } from '@mantine/hooks';
import { IconWand } from '@tabler/icons-react';

import { GenerateOrModifyTextData } from './types';
import { NodeContainer } from '../NodeContainer';
import { GenerateOrModifyTextNodeDataLoader } from './GenerateOrModifyTextNodeDataLoader';
import { RunState } from '../RunState';

type GenerateOrModifyTextNodeProps = {
  id: string;
  data: GenerateOrModifyTextData;
  selected: boolean;
  updateNodeData: (nodeId: string, newData: GenerateOrModifyTextData) => void;
  deleteNode: (nodeId: string) => void;
};

export const GenerateOrModifyTextNode = ({
  id,
  data,
  updateNodeData,
  deleteNode,
  selected = false,
}: GenerateOrModifyTextNodeProps) => {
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
          title="AI Agent"
          label={data.label}
          hovered={hovered}
          selected={selected}
          avatar={<IconWand size={rem(30)} />}
          loading={data.runState?.status === 'loading'}
          description="Create or transform text by instructing an AI agent"
        >
          <GenerateOrModifyTextNodeDataLoader
            id={id}
            data={data}
            deleteNode={deleteNode}
            parentHovered={hovered}
            parentSelected={selected}
            updateNodeData={updateNodeData}
          />
        </NodeContainer>
      </Box>

      <Space h="sm" />

      <RunState data={data} nodeId={id} />
    </>
  );
};
