import { SupportedMessagingIntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';
import { INotificationFormatter } from '../Notifications.types';
import { SlackFormatter } from './formatters/slack';
import { DiscordFormatter } from './formatters/discord';

const ALL: INotificationFormatter[] = [new SlackFormatter(), new DiscordFormatter()];

export class FormatterFactory {
  static get(p: SupportedMessagingIntegrationProvider): INotificationFormatter {
    const formatter = ALL.find((f) => f.supports() === p);
    if (!formatter) throw new Error(`No formatter for ${p}`);
    return formatter;
  }
}
