import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { SourceDocument } from '@app/domains/Sources/Sources.types/SourceDocument';

import { SourceId } from '../Sources.types/SourceId';

type SuccessResponse = {
  type: 'success';
  data: SourceDocument;
};

export const getTextSourceDocument = async ({
  blockId,
  sourceId,
}: {
  blockId: string;
  sourceId: SourceId;
}) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  return axios
    .get<SuccessResponse>(
      `/api/sources/documents/text/${encodeURIComponent(blockId)}?sourceId=${sourceId}`,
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

type Options = Parameters<typeof getTextSourceDocument>;

type GetTextSourceDocumentQueryKey = [typeof QUERY_KEYS.TEXT_SOURCE_DOCUMENT, ...Options];

export const getTextSourceDocumentQueryKey = (options: Options): GetTextSourceDocumentQueryKey => [
  QUERY_KEYS.TEXT_SOURCE_DOCUMENT,
  ...options,
];
