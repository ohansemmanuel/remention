import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';

import { SUPPORTED_INTEGRATIONS_CONFIG } from '../constants';
import { isSupportedOneClickPlatform } from './isSupportedOneClickPlatform';

const isVerifyableLink = (platform: MentionPlatform, url: string) => {
  const linkVerifier = SUPPORTED_INTEGRATIONS_CONFIG[platform]?.linkVerifier;

  if (!linkVerifier) return false;

  return linkVerifier(url);
};

export const isOneClickPostingAvailable = (platform: MentionPlatform, url: string) =>
  isSupportedOneClickPlatform(platform) && isVerifyableLink(platform, url);
