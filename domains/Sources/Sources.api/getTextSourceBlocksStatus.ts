import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { TextSourceBlockStat } from '@app/domains/Sources/Sources.types/TextSourceBlockStat';

type SuccessResponse = {
  type: 'success';
  data: TextSourceBlockStat[];
};

export const getTextSourceBlocksStatus = async (sourceId: SourceId) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  return axios
    .get<SuccessResponse>(`/api/sources/${sourceId}/blocks-status`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    })
    .then((response) => response.data);
};

type Options = Parameters<typeof getTextSourceBlocksStatus>;

type GetTextSourceBlocksStatusQueryKey = [typeof QUERY_KEYS.TEXT_SOURCE_BLOCKS_STATUS, ...Options];

export const getTextSourceBlocksStatusQueryKey = (
  options: Options
): GetTextSourceBlocksStatusQueryKey => [QUERY_KEYS.TEXT_SOURCE_BLOCKS_STATUS, ...options];
