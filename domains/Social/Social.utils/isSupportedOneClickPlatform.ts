import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';

import { SUPPORTED_DIRECT_POSTING_SOCIAL_INTEGRATIONS } from '../constants';
import { SupportedDirectPostingSocialIntegration } from '../Social.types/SocialProvider';

export const isSupportedOneClickPlatform = (
  platform: MentionPlatform
): platform is SupportedDirectPostingSocialIntegration =>
  SUPPORTED_DIRECT_POSTING_SOCIAL_INTEGRATIONS.some(
    (integrationPlatform) => integrationPlatform === platform
  );
