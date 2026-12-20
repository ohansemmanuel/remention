import axios from 'axios';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

type MarkAsReadParams = {
  url: string;
  token: string;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};

type MarkAsReadSuccess = {
  type: 'success';
  data: {
    url: string;
    isRead: boolean;
  };
};

export const markAsRead = async ({ url, token, projectId, workspaceId }: MarkAsReadParams) => {
  const response = await axios.post<MarkAsReadSuccess>(
    '/api/project/mentions/mark-as-read',
    {
      url,
      projectId,
      workspaceId,
    },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
};
