import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';

import { Source } from '../Sources.types/Source';
import { SourceId } from '../Sources.types/SourceId';

type GetSourceResponse = {
  data: Source;
  type: string;
};

export const getSourceById = async (sourceId: SourceId): Promise<Source> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!token) {
    throw new Error('Unauthorized');
  }

  const response = await axios.get<GetSourceResponse>(`/api/sources/${sourceId}`, {
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
    },
  });

  return response.data.data;
};

type Options = Parameters<typeof getSourceById>;

export const getSourceByIdQueryKey = (options: Options) =>
  [QUERY_KEYS.SOURCE_BY_ID, ...(options || [])] as const;
