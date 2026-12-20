import axios from 'axios';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { SupportedMessagingIntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';

export type OAuthPlatform = 'x' | 'reddit' | SupportedMessagingIntegrationProvider;

type CreateOAuthStateParams = {
  platform: OAuthPlatform;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};

type OAuthState = {
  state: string;
  /**
   * S256 PKCE challenge for providers that use PKCE (X), otherwise null
   */
  codeChallenge: string | null;
};

type CreateOAuthStateResponse = {
  type: 'success';
  data: OAuthState;
};

/**
 * Gets the single-use OAuth `state` (and PKCE challenge, for X) to send to the provider
 * when connecting an account
 */
export const createOAuthState = async (params: CreateOAuthStateParams) => {
  const response = await axios.post<CreateOAuthStateResponse>('/api/auth/oauth-state', params);

  return response.data.data;
};
