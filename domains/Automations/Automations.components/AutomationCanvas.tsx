import {
  ReactFlow,
  Background,
  type Node,
  type Edge,
  type Viewport,
  type NodeChange,
  type EdgeChange,
  type NodeOrigin,
  type Connection,
  BackgroundVariant,
  ConnectionLineType,
} from '@xyflow/react';
import { useCallback } from 'react';
import { useMantineTheme } from '@mantine/core';

import '@xyflow/react/dist/style.css';
import { TriggerNode } from './Nodes/TriggerNode';
import { ActionNode } from './Nodes/ActionNode';

type AutomationCanvasProps = {
  nodes: Node[];
  edges: Edge[];
  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect?: (connection: Connection) => void;
  onBeforeDelete?: ({ nodes, edges }: { nodes: Node[]; edges: Edge[] }) => Promise<
    | boolean
    | {
        nodes: Node[];
        edges: Edge[];
      }
  >;
  viewport?: Viewport;
  onInit?: () => void;
  onViewportChange?: (viewport: Viewport) => void;
};

// Customize node positioning and styling
const nodeOrigin: NodeOrigin = [0.5, 0.5];
const connectionLineStyle = { stroke: '#4c6ef5', strokeWidth: 2 };
const defaultEdgeOptions = {
  style: connectionLineStyle,
  animated: true,
  type: 'default',
};

const proOptions = { hideAttribution: true };

const nodeTypes = {
  [TriggerNode.uniqueType]: TriggerNode,
  [ActionNode.uniqueType]: ActionNode,
};

export const AutomationCanvas = ({
  nodes,
  edges,
  onConnect,
  onNodesChange,
  onEdgesChange,
  onBeforeDelete,
  onViewportChange,
  onInit,
}: AutomationCanvasProps) => {
  const theme = useMantineTheme();

  const handleInit = useCallback(() => {
    console.log('Flow initialized');
    onInit?.();
  }, [onInit]);

  return (
    <ReactFlow
      nodes={nodes}
      maxZoom={10}
      minZoom={0.1}
      edges={edges}
      onInit={handleInit}
      onConnect={onConnect}
      nodeTypes={nodeTypes}
      nodeOrigin={nodeOrigin}
      proOptions={proOptions}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onBeforeDelete={onBeforeDelete}
      onViewportChange={onViewportChange}
      deleteKeyCode={['Backspace', 'Delete']}
      defaultEdgeOptions={defaultEdgeOptions}
      defaultViewport={{ x: 0, y: 0, zoom: 1 }}
      style={{ width: '100%', height: '100%' }}
      connectionLineType={ConnectionLineType.SmoothStep}
    >
      <Background
        gap={25}
        size={1}
        style={{ opacity: 0.5 }}
        color={theme.colors.gray[6]}
        variant={BackgroundVariant.Dots}
      />
    </ReactFlow>
  );
};
