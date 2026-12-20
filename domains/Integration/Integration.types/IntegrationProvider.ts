import { SupportedDirectPostingSocialIntegration } from '@app/domains/Social/Social.types/SocialProvider';

export type SupportedMessagingIntegrationProvider = 'slack' | 'discord';

export type IntegrationProvider =
  | SupportedDirectPostingSocialIntegration
  | SupportedMessagingIntegrationProvider;
