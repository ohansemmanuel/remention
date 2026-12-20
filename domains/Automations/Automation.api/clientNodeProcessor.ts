import { getAuth } from 'firebase/auth';

import { AutomationId } from '../Automation.types/AutomationId';
import { KeywordMentionTriggerData } from '../Automation.types/Workflow';
import { ProcessedNodeOutputs } from '../Automation.types/ProcessedNodeOutputs';
import { AutomationCanvasNode } from '../Automation.types/AutomationCanvasNode';

type Params = {
  automationId: AutomationId;
  node: AutomationCanvasNode;
  inputs: ProcessedNodeOutputs[];
  abortSignal?: AbortSignal;
  triggerData: KeywordMentionTriggerData | null;
};

/**
 * Processes a single node on the client-side by calling the backend test run endpoint.
 *
 * @param automationId - The ID of the automation being tested.
 * @param node - The automation node to process.
 * @param inputs - The outputs from the node's predecessors.
 * @param triggerUrl - The URL from the initial trigger event, if available.
 * @param abortSignal - Optional AbortSignal to cancel the fetch request.
 * @returns The processed output of the node.
 */
export const clientNodeProcessor = async ({
  node,
  inputs,
  abortSignal,
  automationId,
  triggerData,
}: Params): Promise<ProcessedNodeOutputs> => {
  try {
    const auth = getAuth();
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

    if (!triggerData && node.type !== 'trigger') {
      throw new Error('Internal error: trigger data is required');
    }

    const response = await fetch(`/api/automations/${automationId}/testrun`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
      },
      body: JSON.stringify({
        node,
        inputs,
        triggerData,
      }),
      signal: abortSignal,
    });

    if (!response.ok) {
      let errorData;

      try {
        errorData = await response.json();
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') {
          console.log(`Request aborted during JSON parsing for node ${node.id}`);
          throw e;
        }

        errorData = { message: await response.text() };
      }

      if (abortSignal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      console.error('Client node processing failed:', errorData);

      throw new Error(
        `Failed to process node ${node.id}: ${response.statusText} - ${
          errorData?.message || 'Unknown error'
        }`
      );
    }

    const result: ProcessedNodeOutputs = await response.json();
    return result;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      console.log(`Fetch aborted for node ${node.id}`);
      throw error;
    }

    console.error(`Error in clientNodeProcessor for node ${node.id}:`, error);
    throw error;
  }
};
