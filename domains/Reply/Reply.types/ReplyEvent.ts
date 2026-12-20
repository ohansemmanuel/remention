import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';

export type ReplyEvent = {
  user_id: string;
  post_id: string;
  timestamp: string;
  project_id: string;
  workspace_id: string;
  keyword_matched: string;
  platform: MentionPlatform;
};
