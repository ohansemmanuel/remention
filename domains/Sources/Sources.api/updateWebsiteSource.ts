import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { SourceId } from '../Sources.types/SourceId';

type UpdateWebsiteSourceParams = {
  sourceId: SourceId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  data: {
    title?: string;
    description?: string;
    addLinks?: { url: string }[];
    removeLinks?: { url: string }[];
  };
};

type UpdateWebsiteSourceResponse = {
  type: 'success';
  message: string;
  data: {
    addedLinksCount: number;
    removedLinksCount: number;
  };
};

export const updateWebsiteSource = async (
  params: UpdateWebsiteSourceParams
): Promise<UpdateWebsiteSourceResponse> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!token) {
    throw new Error('Unauthorized');
  }

  const response = await axios.patch<UpdateWebsiteSourceResponse>(
    `/api/sources/${params.sourceId}?type=website`,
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
