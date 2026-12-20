import {
  FormatterOutput,
  NotificationPayload,
} from '@app/domains/Notifications/Notifications.types';
import { FormatterFactory } from './factory';

export class NotificationsService {
  public static async format(payload: NotificationPayload): Promise<FormatterOutput> {
    const formatter = FormatterFactory.get(payload.destinationPlatform);
    return formatter.format(payload);
  }
}
