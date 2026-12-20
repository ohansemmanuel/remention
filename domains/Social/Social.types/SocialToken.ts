import { BaseToken } from '@app/domains/Integration/Integration.types/BaseToken';

export type RedditToken = BaseToken & {
  platform: 'reddit';
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
};

export type FacebookToken = BaseToken & {
  platform: 'facebook';
  accessToken: string;
};

export type XToken = BaseToken & {
  platform: 'x';
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
};

export type BlueskyToken = BaseToken & {
  platform: 'bsky';
  handle: string;
  appPassword: string;
};

export type SocialToken = RedditToken | FacebookToken | XToken | BlueskyToken;
