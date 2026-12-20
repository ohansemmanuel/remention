import axios from 'axios';

import { UserId } from '@app/domains/User/User.types/UserId';

import { WorkspaceId } from '../Workspace.types/WorkspaceId';

type RemoveWorkspaceMemberParams = {
  userId: UserId;
  workspaceId: WorkspaceId;
};

/**
 * Removes a member from the workspace (admin only)
 */
export const removeWorkspaceMember = async ({
  userId,
  workspaceId,
}: RemoveWorkspaceMemberParams) => {
  try {
    const response = await axios.delete(`/api/workspace-member/${userId}`, {
      params: { workspaceId },
    });

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data) {
      const errorData = error.response.data as { message?: string };

      throw new Error(errorData.message || 'Failed to remove member');
    }

    throw new Error('Failed to remove member');
  }
};
