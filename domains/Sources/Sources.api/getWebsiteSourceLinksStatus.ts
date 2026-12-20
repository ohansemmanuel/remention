import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { WebSourceLinkStat } from '@app/domains/Sources/Sources.types/WebSourceLinkStat';

type SuccessResponse = {
  type: 'success';
  data: WebSourceLinkStat[];
};

export const getWebsiteSourceLinksStatus = async (sourceId: SourceId) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  return axios
    .get<SuccessResponse>(`/api/sources/${sourceId}/links-status`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    })
    .then((response) => response.data);
};

type Options = Parameters<typeof getWebsiteSourceLinksStatus>;

export const getWebsiteSourceLinksStatusQueryKey = (options: Options) =>
  [QUERY_KEYS.WEBSITE_SOURCE_LINKS_STATUS, ...(options || [])] as const;
