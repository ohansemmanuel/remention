import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { Keyword } from '@app/domains/Keyword/Keyword.types/Keyword';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';

type GetProjectKeywordsResponse = {
  type: 'success';
  data: Keyword[];
};

export const getProjectKeywords = async (projectId: ProjectId) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  return axios
    .get<GetProjectKeywordsResponse>(`/api/project/${projectId}/keywords`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    })
    .then((response) => response.data);
};

type Options = Parameters<typeof getProjectKeywords>;

export const getProjectKeywordsQueryKey = (options: Options) =>
  [QUERY_KEYS.PROJECT_KEYWORDS, ...(options || [])] as const;
