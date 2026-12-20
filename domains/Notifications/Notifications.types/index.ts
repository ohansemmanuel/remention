import { SupportedMessagingIntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';
import { MentionPlatform, MentionRelevance } from '@app/domains/Mention/Mention.types/Mention';

export interface NotificationPayload {
  title: string;
  rating?: MentionRelevance['rating'];
  message: string;
  bullets?: string[];
  metadata?: Record<string, string>;
  linkUrl: string;
  author?: string;
  timestamp?: number;
  sourcePlatform: MentionPlatform;
  destinationPlatform: SupportedMessagingIntegrationProvider;
  keyword?: string;
}

type SlackFormatterOutput = {
  blocks: unknown;
};

type DiscordFormatterOutput = {
  embeds: unknown;
  components: unknown;
};

export type FormatterOutput = SlackFormatterOutput | DiscordFormatterOutput;

export interface INotificationFormatter {
  supports(): SupportedMessagingIntegrationProvider;
  format(p: NotificationPayload): FormatterOutput;
}
