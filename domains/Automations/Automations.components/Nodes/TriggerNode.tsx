import { useCallback } from 'react';
import { NodeProps, useReactFlow } from '@xyflow/react';

import { assertNever } from '@app/utils/assertNever';
import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';

import { SubredditTriggerNode } from './SubredditTriggerNode';
import { KeywordMentionsTriggerNode } from './KeywordMentionsTriggerNode';

export type TriggerNodeProps = Extract<AutomationCanvasNode, { type: 'trigger' }>;

export const TriggerNode = ({ id, data, selected }: NodeProps<TriggerNodeProps>) => {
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
    case 'keyword_mentions':
      return (
        <KeywordMentionsTriggerNode
          id={id}
          data={data}
          selected={selected}
          deleteNode={deleteNode}
          updateNodeData={updateNodeData}
        />
      );

    case 'new_subreddit_post':
      return (
        <SubredditTriggerNode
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

TriggerNode.uniqueType = 'trigger';
