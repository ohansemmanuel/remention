import { useCallback } from 'react';
import { NodeProps, useReactFlow } from '@xyflow/react';

import { assertNever } from '@app/utils/assertNever';
import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';

import { WebhookNode } from './WebhookNode';
import { GuardrailNode } from './GuardrailNode';
import { PostReplyNode } from './PostReplyNode';
import { HumaniserNode } from './HumaniserNode';
import { GetNotifiedNode } from './GetNotifiedNode';
import { GenerateOrModifyTextNode } from './GenerateOrModifyTextNode';

export type ActionNodeProps = Extract<AutomationCanvasNode, { type: 'action' }>;

export const ActionNode = ({ id, data, selected }: NodeProps<ActionNodeProps>) => {
  const { setNodes, setEdges } = useReactFlow();

  const updateNodeData = useCallback(
    (nodeId: string, newData: any) => {
      setNodes((nds) =>
        nds.map((node) => {
          if (node.id === nodeId) {
            return { ...node, data: newData };
          }
          return node;
        })
      );
    },
    [setNodes]
  );

  const deleteNode = useCallback(
    (nodeId: string) => {
      // Remove the node
      setNodes((nds) => nds.filter((node) => node.id !== nodeId));
      // Remove all edges connected to this node
      setEdges((eds) => eds.filter((edge) => edge.source !== nodeId && edge.target !== nodeId));
    },
    [setNodes, setEdges]
  );

  switch (data.variant) {
    case 'generate_or_modify_text':
      return (
        <GenerateOrModifyTextNode
          id={id}
          data={data}
          selected={selected}
          deleteNode={deleteNode}
          updateNodeData={updateNodeData}
        />
      );

    case 'guardrail':
      return (
        <GuardrailNode
          id={id}
          data={data}
          selected={selected}
          deleteNode={deleteNode}
          updateNodeData={updateNodeData}
        />
      );

    case 'post_reply':
      return (
        <PostReplyNode
          id={id}
          data={data}
          selected={selected}
          deleteNode={deleteNode}
          updateNodeData={updateNodeData}
        />
      );

    case 'humaniser':
      return (
        <HumaniserNode
          id={id}
          data={data}
          selected={selected}
          deleteNode={deleteNode}
          updateNodeData={updateNodeData}
        />
      );

    case 'get_notified':
      return (
        <GetNotifiedNode
          id={id}
          data={data}
          selected={selected}
          deleteNode={deleteNode}
          updateNodeData={updateNodeData}
        />
      );

    case 'webhook':
      return (
        <WebhookNode
          id={id}
          data={data}
          selected={selected}
          deleteNode={deleteNode}
          updateNodeData={updateNodeData}
        />
      );

    default:
      return assertNever(data);
  }
};

ActionNode.uniqueType = 'action';
