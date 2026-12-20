import { Node } from '@xyflow/react';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ChatModel } from '@app/domains/Chat/Chat.types/ChatModel';
import { TonePreset } from '@app/domains/CustomTone/CustomTone.types/TonePreset';
import { CustomToneId } from '@app/domains/CustomTone/CustomTone.types/CustomToneId';

import {
  SupportedDirectPostingSocialIntegration,
  SupportedMentionDetectionSocialIntegration,
} from '@app/domains/Social/Social.types/SocialProvider';
import { SupportedMessagingIntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';
import { ProcessedNodeOutputs } from './ProcessedNodeOutputs';

export type NodeRunState =
  | { status: 'loading' }
  | { status: 'paused' }
  | { status: 'success'; output: ProcessedNodeOutputs }
  | {
      status: 'error';
      type: 'processing_failed' | 'invalid_node_input' | 'missing_reprocess_input';
      msg?: string;
    }
  | undefined;

export type RementionNodes =
  | {
      // standard subreddit trigger node
      type: 'trigger';
      data: {
        subreddit: string;
        mode?: 'standard';

        variant: 'new_subreddit_post';
        testUrl?: string;

        label?: string;
        runState?: NodeRunState;
      };
    }
  | {
      // advanced subreddit trigger node
      type: 'trigger';
      data: {
        mode: 'advanced';
        subredditRatios: {
          name: string;
          ratio: number; // 1 – 100
        }[];

        variant: 'new_subreddit_post';
        testUrl?: string;

        label?: string;
        runState?: NodeRunState;
      };
    }
  | {
      // keyword trigger node
      type: 'trigger';
      data: {
        keyword: KeywordId | null;
        activePlatforms: SupportedMentionDetectionSocialIntegration[];
        variant: 'keyword_mentions';
        relevance: 'high' | 'medium' | 'low' | ('high' | 'medium' | 'low')[];

        label?: string;
        runState?: NodeRunState;
      };
    }
  | {
      type: 'action';
      data: {
        prompt: string;
        temperature: number;
        systemPrompt: string;
        selectedTone: TonePreset | CustomToneId;
        variant: 'generate_or_modify_text';

        model?: ChatModel;

        // Per-subreddit prompts for advanced mode (subreddit trigger node).
        subredditContexts?: Record<
          string,
          {
            prompt: string;
            systemPrompt: string;
          }
        >;

        label?: string;
        runState?: NodeRunState;
        // Tools
        webSearchEnabled?: boolean;
        selectedSourceIds?: SourceId[];
        memory?: {
          platform: SupportedDirectPostingSocialIntegration;
          connectedAccountId: string;
        };
      };
    }
  | {
      type: 'action';
      data: {
        variant: 'guardrail';
        prompt: string;
        customSystemPrompt?: string;

        label?: string;
        runState?: NodeRunState;
      };
    }
  | {
      type: 'action';
      data: {
        variant: 'post_reply';
        replyWindow: number;
        connectedAccountId: string | null;
        platform: SupportedDirectPostingSocialIntegration | null;

        memoryEnabled?: boolean;
        memoryRetentionDays?: number;

        /**
         * Maximum number of replies / comments posted per day for this automation
         */
        dailyPostLimit?: number;

        label?: string;
        runState?: NodeRunState;
      };
    }
  | {
      type: 'action';
      data: {
        variant: 'humaniser';
        mode?: 'manual' | 'automatic';
        manualOptions?: {
          removeEmojis: boolean;
          removeNeedlessPunctuation: boolean;
          lowercaseAbbreviations: boolean;
        };

        label?: string;
        runState?: NodeRunState;
      };
    }
  | {
      type: 'action';
      data: {
        variant: 'get_notified';
        platform: SupportedMessagingIntegrationProvider | null;
        connectedAccountId: string | null;

        label?: string;
        runState?: NodeRunState;
      };
    }
  | {
      type: 'action';
      data: {
        variant: 'webhook';
        url: string;
        signingSecret?: string;

        label?: string;
        runState?: NodeRunState;
      };
    };

export type AutomationCanvasNode = Node & RementionNodes;

export type TriggerNode = Extract<AutomationCanvasNode, { type: 'trigger' }>;

export type SubredditTriggerNode = Extract<
  TriggerNode,
  { data: { variant: 'new_subreddit_post' } }
>;

export type GenerateOrModifyTextNode = Extract<
  AutomationCanvasNode,
  { type: 'action'; data: { variant: 'generate_or_modify_text' } }
>;

export type GuardrailNode = Extract<
  AutomationCanvasNode,
  { type: 'action'; data: { variant: 'guardrail' } }
>;

export type PostReplyNode = Extract<
  AutomationCanvasNode,
  { type: 'action'; data: { variant: 'post_reply' } }
>;

export type HumaniserNode = Extract<
  AutomationCanvasNode,
  { type: 'action'; data: { variant: 'humaniser' } }
>;

export type GetNotifiedNode = Extract<
  AutomationCanvasNode,
  { type: 'action'; data: { variant: 'get_notified' } }
>;

export type WebhookNode = Extract<
  AutomationCanvasNode,
  { type: 'action'; data: { variant: 'webhook' } }
>;

export type AdvancedSubredditTriggerNode = Extract<
  AutomationCanvasNode,
  { type: 'trigger'; data: { mode: 'advanced' } }
>;

export type StandardSubredditTriggerNode = Extract<
  AutomationCanvasNode,
  { type: 'trigger'; data: { mode?: 'standard' } }
>;

export const isAutomationCanvasNode = (node: Node): node is AutomationCanvasNode =>
  node.type === 'trigger' || node.type === 'action';

export const isStandardSubredditTriggerNode = (
  node: AutomationCanvasNode
): node is StandardSubredditTriggerNode =>
  node.type === 'trigger' &&
  node.data.variant === 'new_subreddit_post' &&
  (node.data.mode === 'standard' || node.data.mode === undefined);

export const isAdvancedSubredditTriggerNode = (
  node: AutomationCanvasNode
): node is AdvancedSubredditTriggerNode =>
  node.type === 'trigger' &&
  node.data.variant === 'new_subreddit_post' &&
  node.data.mode === 'advanced';
