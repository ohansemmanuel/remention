import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';

import { Source } from '../Sources.types/Source';
import { SourceType, SourceStatus } from '../Sources.types/SourceDTO';

type GetSourcesResponse = {
  data: Source[];
  type: string;
};

export const getProjectSources = async (
  projectId: ProjectId,
  type: SourceType,
  status?: SourceStatus
): Promise<Source[]> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!token) {
    throw new Error('Unauthorized');
  }

  const params = new URLSearchParams({
    projectId,
    type,
    ...(status && { status }),
  });

  const response = await axios.get<GetSourcesResponse>(`/api/sources?${params.toString()}`, {
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
    },
  });

  return response.data.data;
};

type Options = Parameters<typeof getProjectSources>;

export const getProjectSourcesQueryKey = (options: Options) =>
  [QUERY_KEYS.PROJECT_SOURCES, ...(options || [])] as const;
