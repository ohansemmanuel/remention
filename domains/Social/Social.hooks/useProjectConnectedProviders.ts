import { useQuery } from 'react-query';
import { useUser } from 'next-firebase-auth';

import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { useIsDoNotExposeToClientPath } from '@app/utils/isDoNotExposeToClientPath';

import {
  getProjectConnectedProviders,
  getProjectConnectedProvidersQueryKey,
} from '../Social.api/getProjectConnectedProviders';

export function useProjectConnectedProviders(projectId: ProjectId) {
  const user = useUser();
  const isDoNotExposeToClientPath = useIsDoNotExposeToClientPath();

  return useQuery(
    getProjectConnectedProvidersQueryKey(user.id as UserId, projectId),
    async () => {
      const token = await user?.getIdToken();
      if (!token) throw new Error('No token available');

      return getProjectConnectedProviders({ token, projectId });
    },
    {
      enabled: !!user?.id && !isDoNotExposeToClientPath,
    }
  );
}
