import { BaseToken } from '../BaseToken';

export type SlackToken = BaseToken & {
  platform: 'slack';
  teamId: string;
  accessToken: string;
  teamName: string;
  expiresAt: number | null;
  incomingWebhook: {
    channel: string;
    channelId: string;
    url: string;
  };
};
