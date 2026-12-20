import { AutomationFlow } from '../Automation.types/AutomationFlow';

/**
 * Preview images are regenerated at most this often
 */
export const PREVIEW_REGENERATION_COOLDOWN_MS = 5 * 60 * 1000;

/**
 * The parts of a flow a preview image shows: nodes and edges, not positions or viewport
 */
const getStructuralFlow = (flow: AutomationFlow) => ({
  nodes: flow.nodes.map((node) => ({ id: node.id, type: node.type, data: node.data })),
  edges: flow.edges.map((edge) => ({ id: edge.id, source: edge.source, target: edge.target })),
});

/**
 * Whether an automation's preview image should be regenerated after its flow changed:
 * the structure must differ and the last preview must be older than the cooldown.
 * @param lastPreviewUpdate - When the current preview was generated (ms), if known
 */
export const shouldRegenerateAutomationPreview = (params: {
  previousFlow: AutomationFlow;
  nextFlow: AutomationFlow;
  lastPreviewUpdate: number | null;
  now?: number;
}) => {
  const { previousFlow, nextFlow, lastPreviewUpdate, now = Date.now() } = params;

  if (lastPreviewUpdate !== null && now - lastPreviewUpdate < PREVIEW_REGENERATION_COOLDOWN_MS) {
    return false;
  }

  return (
    JSON.stringify(getStructuralFlow(previousFlow)) !== JSON.stringify(getStructuralFlow(nextFlow))
  );
};
