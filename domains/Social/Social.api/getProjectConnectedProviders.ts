import axios from 'axios';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { ConnectedIntegration } from '@app/domains/Integration/Integration.types/ConnectedIntegration';

import { ConnectedProvider } from '../Social.types/SocialProvider';

export const getProjectConnectedProvidersQueryKey = (userId: UserId, projectId: ProjectId) => [
  QUERY_KEYS.CONNECTED_PROVIDERS,
  userId,
  projectId,
];

export type GetConnectedProvidersResponse = {
  type: 'success';
  data: [ConnectedProvider[], ConnectedIntegration[]];
};

export const getProjectConnectedProviders = async ({
  token,
  projectId,
}: {
  token: string;
  projectId: ProjectId;
}): Promise<GetConnectedProvidersResponse> => {
  try {
    const response = await axios.get<GetConnectedProvidersResponse>(
      `/api/project/${projectId}/integrations`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch connected providers');
  }
};
