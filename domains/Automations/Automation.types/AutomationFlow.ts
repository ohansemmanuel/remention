import { Edge } from '@xyflow/react';
import { AutomationCanvasNode } from './AutomationCanvasNode';

export type AutomationFlow = {
  nodes: AutomationCanvasNode[];
  edges: Edge[];
  viewport: {
    x: number;
    y: number;
    zoom: number;
  };
};
