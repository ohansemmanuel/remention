import axios from 'axios';
import { KeywordId } from '../Keyword.types/KeywordId';

type UpdateKeywordParams = {
  token: string;
  query: string;
  ratingFocus: string;
};

type UpdateKeywordResponse = {
  type: 'success';
  message: string;
};

export const updateKeyword = async (keywordId: KeywordId, params: UpdateKeywordParams) =>
  axios
    .patch<UpdateKeywordResponse>(
      `/api/keyword/${keywordId}`,
      {
        query: params.query || null,
        ratingFocus: params.ratingFocus || null,
      },
      {
        headers: {
          Authorization: params.token ? `Bearer ${params.token}` : '',
        },
      }
    )
    .then((response) => response.data);

type ReplaceAndReprocessResponse = {
  type: 'success';
  message: string;
  data: {
    newKeywordId: KeywordId;
    tasksQueued: number;
    projectId: string;
    workspaceId: string;
  };
};

export const replaceAndReprocessKeyword = async (
  keywordId: KeywordId,
  params: UpdateKeywordParams
) =>
  axios
    .post<ReplaceAndReprocessResponse>(
      `/api/keyword/${keywordId}/replace-and-reprocess`,
      {
        query: params.query || null,
        ratingFocus: params.ratingFocus || null,
      },
      {
        headers: {
          Authorization: params.token ? `Bearer ${params.token}` : '',
        },
      }
    )
    .then((response) => response.data);
