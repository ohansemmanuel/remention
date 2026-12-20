import { SupportedMessagingIntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';
import { capitalize } from '@app/ui-lib/utils/capitalize';
import { NotificationPayload, INotificationFormatter } from '../../Notifications.types';
import { getPlatformLogo } from '../../Notifications.utils/getPlatformLogo';
import { getRatingEmoji } from '../../Notifications.utils/getRatingEmoji';

export class DiscordFormatter implements INotificationFormatter {
  supports(): SupportedMessagingIntegrationProvider {
    return 'discord';
  }

  format(notification: NotificationPayload) {
    return {
      // 1) Embed for rich content
      embeds: [
        {
          author: {
            name: capitalize(notification.sourcePlatform), // e.g. “Twitter”
            icon_url: getPlatformLogo(notification.sourcePlatform, 16), // your 16 px icon URL
          },
          fields: [
            {
              name: 'Keyword',
              value: `#${notification.keyword}`, // inline so it sits side-by-side
              inline: true,
            },
            {
              name: 'Date',
              value: new Date(notification.timestamp || Date.now()).toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              }),
              inline: true,
            },
            {
              name: 'Relevance',
              value: `${getRatingEmoji(notification.rating || 'medium')} ${capitalize(
                notification.rating || 'medium'
              )} relevance`,
              inline: false,
            },
          ],
          title: notification.title, // maps to your *bold* title
          description: notification.message, // plain-text body
          timestamp: new Date(notification.timestamp || Date.now()).toISOString(),
          // you can also set a color: e.g. 0x1DA1F2 for Twitter blue
          // color: 0x1DA1F2,
        },
      ],

      // 2) Components for interactive elements
      components: [
        {
          type: 1, // ActionRow
          components: [
            {
              type: 2, // Button
              style: 5, // Link button
              label: 'View Post',
              url: notification.linkUrl,
            },
          ],
        },
      ],
    };
  }
}
