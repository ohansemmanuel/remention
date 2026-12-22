import axios from 'axios';
import { getAuth } from 'firebase/auth';
import { QUERY_KEYS } from '@app/constants/queryKeys';

import { KeywordSuggestionError } from '../Project.types/KeywordSuggestionError';

type SuggestedKeyword = {
  query?: string;
  value?: string;
  ratingFocus?: string;
};

export type SuggestedMetadataResponse = {
  type: 'success';
  data: {
    title: string;
    description: string;
    image: string | null;
    keywords: SuggestedKeyword[];
    keywordSuggestionError?: KeywordSuggestionError;
  };
};

export const getSuggestedMetadata = async ({ url, name }: { url: string; name: string }) => {
  const params = {
    url: encodeURIComponent(url),
    name: encodeURIComponent(name),
  };

  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  return axios
    .get<SuggestedMetadataResponse>('/api/project/suggested-metadata', {
      params,
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    })
    .then((response) => response.data);
};

type Options = Parameters<typeof getSuggestedMetadata>;

export const getSuggestedMetadataQueryKey = (options: Options) =>
  [QUERY_KEYS.PROJECT_SUGGESTED_METADATA, ...(options || [])] as const;
