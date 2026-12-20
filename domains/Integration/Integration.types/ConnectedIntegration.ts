import { SupportedMessagingIntegrationProvider } from './IntegrationProvider';

export type ConnectedIntegration = {
  platform: SupportedMessagingIntegrationProvider;
  platformUserId: string;
  platformUserName: string;
  createdAt: number;
  updatedAt: number;
};
