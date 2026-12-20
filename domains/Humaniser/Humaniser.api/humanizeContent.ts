import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { Humaniser } from '../Humaniser.types/Humaniser';

type HumanizeContentParams = {
  text: string;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};

export const humanizeContent = async (params: HumanizeContentParams) => {
  const auth = getAuth();

  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!token) {
    throw new Error('Unauthorized');
  }

  const response = await axios.post<{ data: Humaniser; msg: string }>('/api/humanizer', params, {
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
    },
  });

  return response.data.data;
};
