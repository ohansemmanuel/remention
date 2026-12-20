import { useHover } from '@mantine/hooks';
import { Box, rem, Space } from '@mantine/core';
import { IconBell } from '@tabler/icons-react';

import { RunState } from '../RunState';
import { NodeContainer } from '../NodeContainer';

import { GetNotifiedData } from './types';
import { GetNotifiedNodeDataLoader } from './GetNotifiedNodeDataLoader';

type GetNotifiedNodeProps = {
  id: string;
  selected: boolean;
  data: GetNotifiedData;
  deleteNode: (nodeId: string) => void;
  updateNodeData: (nodeId: string, newData: GetNotifiedData) => void;
};

export const GetNotifiedNode = ({
  id,
  data,
  selected,
  deleteNode,
  updateNodeData,
}: GetNotifiedNodeProps) => {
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
          title="Get Notified"
          hovered={hovered}
          selected={selected}
          loading={data.runState?.status === 'loading'}
          avatar={<IconBell size={rem(25)} />}
          description="Send notifications to your channels e.g., Slack or Discord"
        >
          <GetNotifiedNodeDataLoader
            id={id}
            data={data}
            hovered={hovered}
            selected={selected}
            deleteNode={deleteNode}
            updateNodeData={updateNodeData}
          />
        </NodeContainer>
      </Box>

      <Space h="sm" />

      <RunState data={data} nodeId={id} />
    </>
  );
};
