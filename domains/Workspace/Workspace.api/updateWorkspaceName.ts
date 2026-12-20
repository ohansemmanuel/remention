import axios from 'axios';
import { WorkspaceId } from '../Workspace.types/WorkspaceId';

type UpdateWorkspaceNameParams = {
  workspaceId: WorkspaceId;
  name: string;
  token: string;
};

export const updateWorkspaceName = async ({
  workspaceId,
  name,
  token,
}: UpdateWorkspaceNameParams) => {
  try {
    const response = await axios.patch(
      `/api/workspace/${workspaceId}`,
      { name },
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data) {
      const errorData = error.response.data as { message?: string };
      throw new Error(errorData.message || 'Failed to update workspace name');
    }
    throw new Error('Failed to update workspace name');
  }
};
