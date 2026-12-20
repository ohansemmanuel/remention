import axios from 'axios';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '../Workspace.types/WorkspaceId';

type UpdateMemberNameParams = {
  userId: UserId;
  workspaceId: WorkspaceId;
  name: string;
  token: string;
};

export const updateMemberName = async ({
  userId,
  workspaceId,
  name,
  token,
}: UpdateMemberNameParams) => {
  try {
    const response = await axios.patch(
      `/api/workspace-member/${userId}`,
      { name, workspaceId },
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

      throw new Error(errorData.message || 'Failed to update member name');
    }
    throw new Error('Failed to update member name');
  }
};
