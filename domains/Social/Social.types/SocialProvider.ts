export type SupportedDirectPostingSocialIntegration = 'reddit' | 'x' | 'bsky';

export type SupportedMentionDetectionSocialIntegration =
  | 'reddit'
  | 'x'
  | 'bsky'
  | 'linkedin'
  | 'facebook'
  | 'threads'
  | 'youtube';

export type ConnectedProvider = {
  platform: SupportedDirectPostingSocialIntegration;
  platformUserId: string;
  platformUserName: string;
  createdAt: number;
  updatedAt: number;
};
