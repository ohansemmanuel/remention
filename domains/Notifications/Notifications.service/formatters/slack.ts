// services/formatters/SlackStringFormatter.ts

import { SupportedMessagingIntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';
import { capitalize } from '@app/ui-lib/utils/capitalize';
import { NotificationPayload, INotificationFormatter } from '../../Notifications.types';
import { getPlatformLogo } from '../../Notifications.utils/getPlatformLogo';
import { getRatingEmoji } from '../../Notifications.utils/getRatingEmoji';

export class SlackFormatter implements INotificationFormatter {
  supports(): SupportedMessagingIntegrationProvider {
    return 'slack';
  }

  format(notification: NotificationPayload) {
    return {
      blocks: [
        {
          type: 'context',
          elements: [
            {
              type: 'image',
              image_url: getPlatformLogo(notification.sourcePlatform, 16),
              alt_text: notification.sourcePlatform,
            },
            {
              type: 'mrkdwn',
              text: `${capitalize(notification.sourcePlatform)}`,
            },
            {
              type: 'plain_text',
              text: '|',
              emoji: false,
            },
            {
              type: 'mrkdwn',
              text: `\`#${notification.keyword}\``,
            },
            {
              type: 'plain_text',
              text: '|',
              emoji: false,
            },
            {
              type: 'mrkdwn',
              text: `_${new Date(notification.timestamp || Date.now()).toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}_`,
            },
          ],
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `${getRatingEmoji(notification.rating || 'medium')} ${capitalize(
              notification.rating || 'medium'
            )} relevance`,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*${notification.title}*`,
          },
        },
        {
          type: 'section',
          text: {
            type: 'plain_text',
            text: notification.message,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: 'View Post',
              },
              url: notification.linkUrl,
            },
          ],
        },
        {
          type: 'divider',
        },
      ],
    };
  }
}
