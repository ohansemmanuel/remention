export const STORAGE_BUCKETS = {
  SOURCE_WORKFLOW_TEMP: 'source_workflow_temp',
  MENTIONS_WORKFLOW_TEMP: 'mentions_workflow_temp',
  AUTOMATION_PREVIEW_IMAGES: 'automation_preview_images',
} as const;

export const R2_URL = process.env.STORAGE_BASE_URL;

export const LOCAL_STORAGE_KEY = {
  mention_previews: 'mention_previews',
  selected_reply_tone: 'selected_reply_tone',
  selected_chat_model: 'selected_chat_model',
  selected_chat_tools: 'selected_chat_tools',
  reply_character_limit: 'reply_character_limit',
  warmup_schedule_selected_tab: 'warmup_schedule_selected_tab',
  automatic_read_mentions_enabled: 'automatic_read_mentions_enabled',
  credit_warning_dismissed_at: 'credit_warning_dismissed_at',
} as const;
