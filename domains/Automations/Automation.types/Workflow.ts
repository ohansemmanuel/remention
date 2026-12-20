import { InferType, object, string, number, array } from 'yup';

export type WorkflowValidationErrors =
  | {
      severity: 'error';
      msg: string;
      type: 'no_trigger_node' | 'multiple_trigger_nodes' | 'cycle_in_workflow';
    }
  | {
      severity: 'error';
      msg: string;
      type: 'invalid_node_input';
      nodeId: string;
    }
  | {
      severity: 'error';
      msg: string;
      type: 'post_reply_platform_mismatch';
      nodeId: string;
      edgeIds: string[];
    }
  | {
      severity: 'warning';
      msg: string;
      type: 'post_reply_platform_partial_match';
      nodeId: string;
      edgeIds: string[];
    };

/**
 * Input required for triggering a workflow via mention trigger
 */
export const keywordMentionTriggerSchema = object({
  url: string().required('Keyword mention trigger data must contain a URL'),
  text: string().required('Keyword mention trigger data must contain a text'),
  title: string().required('Keyword mention trigger data must contain a title'),
  author: string().required('Keyword mention trigger data must contain an author'),
  platform: string()
    .oneOf([
      'x',
      'reddit',
      'bsky',
      'linkedin',
      'facebook',
      'threads',
      'tiktok',
      'instagram',
      'youtube',
    ])
    .required('Keyword mention trigger data must contain a platform'),
  /**
   * NB: optional for backward compatibility with old workflows
   * Can be removed once all workflows are updated
   * to use the upstash workflow
   */
  timestamp: number().nullable().optional(),
  rating: string()
    .oneOf(['high', 'medium', 'low'], 'Rating must be high, medium, or low')
    .optional(),
  keyword: string().optional(),
  media: array()
    .of(
      object({
        type: string().oneOf(['image', 'video']),
        url: string().required(),
      })
    )
    .nullable()
    .optional(),
});

export type KeywordMentionTriggerData = InferType<typeof keywordMentionTriggerSchema>;

/**
 * Input required for reddit karma builder trigger
 */
export const redditKarmaBuilderTriggerSchema = object({
  subreddit: string().required('Trigger data must contain a subreddit'),
});

export type RedditKarmaBuilderTriggerData = InferType<typeof redditKarmaBuilderTriggerSchema>;
