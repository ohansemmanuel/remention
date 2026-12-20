import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';

import { CustomTone } from '../CustomTone.types/CustomTone';

type GetCustomTonesResponse = {
  type: 'success';
  data: CustomTone[];
};

export const getCustomTones = async (projectId: ProjectId) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  return axios
    .get<GetCustomTonesResponse>(`/api/tone?projectId=${projectId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    })
    .then((response) => response.data);
};

type Options = Parameters<typeof getCustomTones>;

export const getCustomTonesQueryKey = (options: Options) =>
  [QUERY_KEYS.CUSTOM_TONES, ...(options || [])] as const;
