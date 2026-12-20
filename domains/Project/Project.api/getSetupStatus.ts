import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';

import { ProjectId } from '../Project.types/ProjectId';

export type SetupStatus = {
  hasReplyInstruction: boolean;
  hasSearchQuery: boolean;
  hasRatingFocus: boolean;
  hasSources: boolean;
  hasFirstReplyGeneration: boolean;
};

type GetSetupStatusResponse = {
  type: 'success';
  data: SetupStatus;
};

export const getSetupStatus = async (projectId: ProjectId): Promise<SetupStatus> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.get<GetSetupStatusResponse>(
    `/api/project/${projectId}/setup-status`,
    {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    }
  );

  return response.data.data;
};

export const getSetupStatusQueryKey = (projectId: ProjectId) =>
  [QUERY_KEYS.SETUP_STATUS, projectId] as const;
