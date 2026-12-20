import { SlackToken } from './slack/SlackToken';
import { DiscordToken } from './discord/DiscordToken';

// Union of acceptable types
export type IntegrationToken = SlackToken | DiscordToken;
