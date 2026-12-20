import { useHover } from '@mantine/hooks';
import { Box, rem, Space } from '@mantine/core';
import { IconWebhook } from '@tabler/icons-react';

import { RunState } from '../RunState';
import { NodeContainer } from '../NodeContainer';

import { WebhookData } from './types';
import { DeleteNode } from '../../DeleteNode';
import { WebhookNodeContent } from './WebhookNodeContent';
import { NodeToolbarContainer } from '../../NodeToolbarContainer';

type WebhookNodeProps = {
  id: string;
  data: WebhookData;
  selected: boolean;
  deleteNode: (nodeId: string) => void;
  updateNodeData: (nodeId: string, newData: WebhookData) => void;
};

const WebhookNodeMenu = ({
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

export const WebhookNode = ({
  id,
  data,
  selected,
  deleteNode,
  updateNodeData,
}: WebhookNodeProps) => {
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
          title="Webhook"
          hovered={hovered}
          selected={selected}
          minContentWidth="420px"
          loading={data.runState?.status === 'loading'}
          avatar={<IconWebhook size={rem(25)} />}
          description="Send automation results to your webhook URL"
        >
          <WebhookNodeMenu
            id={id}
            selected={selected}
            deleteNode={deleteNode}
            show={(hovered || selected) && !isProcessingNode}
          />

          <WebhookNodeContent id={id} data={data} updateNodeData={updateNodeData} />
        </NodeContainer>
      </Box>

      <Space h="sm" />

      <RunState data={data} nodeId={id} />
    </>
  );
};
