import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { SourceId } from '../Sources.types/SourceId';

type UpdateTextSourceParams = {
  sourceId: SourceId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  data: {
    title?: string;
    description?: string;
    addBlocks?: { content: string }[];
  };
};

type UpdateTextSourceResponse = {
  type: 'success';
  message: string;
  data: {
    addedBlocksCount: number;
  };
};

export const updateTextSource = async (
  params: UpdateTextSourceParams
): Promise<UpdateTextSourceResponse> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!token) {
    throw new Error('Unauthorized');
  }

  const response = await axios.patch<UpdateTextSourceResponse>(
    `/api/sources/${params.sourceId}?type=text`,
    {
      projectId: params.projectId,
      workspaceId: params.workspaceId,
      data: params.data,
    },
    {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    }
  );

  return response.data;
};
