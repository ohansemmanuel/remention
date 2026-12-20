import { KeywordMentionTriggerData } from './Workflow';

export type TriggerNodeOutput = {
  type: 'trigger';
  output: KeywordMentionTriggerData; // A subset of the EnrichedMention schema
};

export type GenerateOrModifyTextNodeOutput = {
  type: 'generate_or_modify_text';
  output: string;
};

export type GuardrailNodeOutput = {
  type: 'guardrail';
  output: ProcessedNodeOutputs[] | null;
  reason?: string;
};

export type PostReplyNodeOutput = {
  type: 'post_reply';
  output: string;
  memoryResult?: {
    platform: string;
    subreddit?: string;
    isPromotional: boolean;
    retentionDays: number;
    message: string;
  };
};

export type HumaniserNodeOutput = {
  type: 'humaniser';
  output: string;
};

export type GetNotifiedNodeOutput = {
  type: 'get_notified';
  output: string;
};

/**
 * Webhook payload structure sent to external webhook URLs
 *
 * This structure includes:
 * - data: The actual output from the automation node processing
 * - meta: Global context data about the automation run
 */
export type WebhookPayload = {
  /**
   * The actual output data from the automation node processing
   * This contains the result of the previous nodes in the workflow
   */
  data: ProcessedNodeOutputs[];

  /**
   * Meta information about the automation run
   * This provides context about the trigger and automation that generated the data
   */
  meta: {
    /**
     * The automation that generated this webhook call
     */
    automationId: string;

    /**
     * The project this automation belongs to
     */
    projectId: string;

    /**
     * The workspace this automation belongs to
     */
    workspaceId: string;

    /**
     * The trigger data that initiated this automation run
     */
    triggerData: KeywordMentionTriggerData;

    /**
     * Timestamp when the webhook was sent (Unix timestamp in seconds)
     */
    timestamp: number;

    /**
     * The ID of the webhook node that sent this payload
     */
    webhookNodeId: string;

    /**
     * The response from the webhook call - used internally on the FE to display a success/error message
     */
    webhookResponse?: {
      success: boolean;
      statusCode: number;
      message: string;
    };
  };
};

export type WebhookNodeOutput = {
  type: 'webhook';
  output: WebhookPayload;
};

export type ProcessedNodeOutputs =
  | TriggerNodeOutput
  | WebhookNodeOutput
  | GuardrailNodeOutput
  | PostReplyNodeOutput
  | HumaniserNodeOutput
  | GetNotifiedNodeOutput
  | GenerateOrModifyTextNodeOutput;
