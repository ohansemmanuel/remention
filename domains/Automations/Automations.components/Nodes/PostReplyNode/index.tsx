import { Box, rem, Space } from '@mantine/core';
import { useHover } from '@mantine/hooks';
import { IconSend } from '@tabler/icons-react';

import { RunState } from '../RunState';
import { NodeContainer } from '../NodeContainer';

import { PostReplyData } from './types';
import { PostReplyNodeDataLoader } from './PostReplyNodeDataLoader';

import { PostReplyNodeValidationMessages } from './PostReplyNodeValidationMessages';

type PostReplyNodeProps = {
  id: string;
  data: PostReplyData;
  selected: boolean;
  updateNodeData: (nodeId: string, newData: PostReplyData) => void;
  deleteNode: (nodeId: string) => void;
};

export const PostReplyNode = ({
  id,
  data,
  selected,
  deleteNode,
  updateNodeData,
}: PostReplyNodeProps) => {
  const { hovered, ref } = useHover();

  return (
    <>
      <Box
        opacity={data.runState?.status === 'paused' ? 0.5 : 1}
        sx={{
          position: 'relative',
          transition: 'opacity 300ms ease-in',
        }}
      >
        <NodeContainer
          ref={ref}
          label={data.label}
          title="Post Reply"
          hovered={hovered}
          selected={selected}
          leftHandleStyles={{
            left: 8,
          }}
          rightHandleStyles={{
            right: 8,
          }}
          loading={data.runState?.status === 'loading'}
          avatar={<IconSend size={rem(24)} />}
          description="Reply to a mention using any of your connected accounts"
        >
          <PostReplyNodeDataLoader
            id={id}
            data={data}
            hovered={hovered}
            selected={selected}
            deleteNode={deleteNode}
            updateNodeData={updateNodeData}
          />
        </NodeContainer>

        <PostReplyNodeValidationMessages id={id} />
      </Box>

      <Space h="sm" />

      <RunState data={data} nodeId={id} />
    </>
  );
};
