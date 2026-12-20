import { BaseToken } from '../BaseToken';

export type DiscordToken = BaseToken & {
  platform: 'discord';
  guildId: string;
  accessToken: string;
  guildName: string;
  expiresAt: number | null;
  tokenType: string;
  webhookId: string;
  webhookToken: string;
  refreshToken: string;
  hasFullAccess: boolean;
  channelInfo: {
    channelId: string;
    channelName: string;
  };
};
