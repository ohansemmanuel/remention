import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { responseTypes } from '@app/constants/server';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { Automation } from '@app/domains/Automations/Automation.types/Automation';

type GetProjectAutomationsParams = {
  projectId: ProjectId;
};

type GetProjectAutomationsResponse = {
  type: typeof responseTypes.SUCCESS;
  data: Automation[];
};

export const getProjectAutomations = async (params: GetProjectAutomationsParams) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.get<GetProjectAutomationsResponse>('/api/automations', {
    params: { projectId: params.projectId },
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
    },
  });

  return response.data.data;
};

type Options = Parameters<typeof getProjectAutomations>;

export const getProjectAutomationsQueryKey = (options: Options) =>
  [QUERY_KEYS.PROJECT_AUTOMATIONS, ...(options || [])] as const;
