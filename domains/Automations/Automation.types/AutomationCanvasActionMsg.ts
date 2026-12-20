export type SubmenuAction =
  | {
      type: 'prompt_clicked';
    }
  | {
      type: 'webhook_clicked';
    }
  | {
      type: 'guardrail_clicked';
    }
  | {
      type: 'humaniser_clicked';
    }
  | {
      type: 'post_reply_clicked';
    }
  | {
      type: 'get_notified_clicked';
    }
  | { type: 'subreddit_trigger_clicked' }
  | { type: 'keyword_mentions_trigger_clicked' };

export type AutomationCanvasActionMsg = { type: 'condition_clicked' } | SubmenuAction;
