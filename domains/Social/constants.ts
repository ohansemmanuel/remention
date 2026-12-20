import {
  SupportedDirectPostingSocialIntegration,
  SupportedMentionDetectionSocialIntegration,
} from './Social.types/SocialProvider';
import { MentionPlatform } from '../Mention/Mention.types/Mention';
import { isReplyableXUrl } from '../Reply/Reply.utils/isReplyableXUrl';
import { isReplyableRedditUrl } from '../Reply/Reply.utils/isReplyableRedditUrl';
import { SupportedMessagingIntegrationProvider } from '../Integration/Integration.types/IntegrationProvider';

export const SUPPORTED_DIRECT_POSTING_SOCIAL_INTEGRATIONS = [
  'reddit',
  'x',
  'bsky',
] as SupportedDirectPostingSocialIntegration[];

export const SUPPORTED_MENTION_DETECTION_SOCIAL_INTEGRATIONS = [
  'reddit',
  'x',
  'bsky',
  'linkedin',
  'facebook',
  'threads',
  'youtube',
] as SupportedMentionDetectionSocialIntegration[];

export const SUPPORTED_MESSAGING_INTEGRATIONS: SupportedMessagingIntegrationProvider[] = [
  'slack',
  'discord',
];

export const SUPPORTED_INTEGRATIONS_CONFIG: Record<
  MentionPlatform,
  { linkVerifier: ((url: string) => boolean) | null }
> = {
  reddit: {
    linkVerifier: isReplyableRedditUrl,
  },
  facebook: {
    linkVerifier: null,
  },
  x: {
    linkVerifier: isReplyableXUrl,
  },
  bsky: {
    linkVerifier: (url: string) => /bsky\.app\/profile\/[^/]+\/post\/[^/?]+/.test(url),
  },
  linkedin: {
    linkVerifier: null,
  },
  threads: {
    linkVerifier: null,
  },
  tiktok: {
    linkVerifier: null,
  },
  instagram: {
    linkVerifier: null,
  },
  youtube: {
    linkVerifier: null,
  },
};
