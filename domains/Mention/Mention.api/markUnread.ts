import axios from 'axios';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

type MarkUnreadParams = {
  url: string;
  token: string;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};

type MarkUnreadSuccess = {
  type: 'success';
  data: {
    url: string;
    isRead: false;
  };
};

export const markUnread = async ({ url, token, projectId, workspaceId }: MarkUnreadParams) => {
  const response = await axios.post<MarkUnreadSuccess>(
    '/api/project/mentions/mark-unread',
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
