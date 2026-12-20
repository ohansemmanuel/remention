import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';

import { Label } from '../Label.types/Label';

type GetLabelsParams = {
  projectId: string;
};

export const getLabels = async ({ projectId }: GetLabelsParams): Promise<Label[]> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.get(`/api/project/${projectId}/labels`, {
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
    },
  });

  return response.data.data;
};

export const getLabelsQueryKey = (projectId: string) => [QUERY_KEYS.MENTION_LABELS, projectId];
