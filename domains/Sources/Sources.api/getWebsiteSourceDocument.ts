import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { SourceDocument } from '@app/domains/Sources/Sources.types/SourceDocument';
import { SourceId } from '../Sources.types/SourceId';

type SuccessResponse = {
  type: 'success';
  data: SourceDocument;
};

export const getWebsiteSourceDocument = async ({
  url,
  sourceId,
}: {
  url: string;
  sourceId: SourceId;
}) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  return axios
    .get<SuccessResponse>(
      `/api/sources/documents/web/${encodeURIComponent(url)}?sourceId=${sourceId}`,
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
        },
      }
    )
    .then((response) => response.data)
    .catch((error) => {
      if (error.response.status === 404) {
        return { data: null };
      }

      throw error;
    });
};

type Options = Parameters<typeof getWebsiteSourceDocument>;

export const getWebsiteSourceDocumentQueryKey = (options: Options) =>
  [QUERY_KEYS.WEBSITE_SOURCE_DOCUMENT, ...(options || [])] as const;
