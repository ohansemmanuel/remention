import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { Source } from '../Sources.types/Source';

type CreateTextSourceParams = {
  blocks: { content: string }[];
  title: string;
  description?: string;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};

export const createTextSource = async (params: CreateTextSourceParams): Promise<Source> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!token) {
    throw new Error('Unauthorized');
  }

  const response = await axios.post<{ data: Source; message: string }>(
    '/api/sources',
    {
      type: 'text',
      ...params,
    },
    {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    }
  );

  return response.data.data;
};
