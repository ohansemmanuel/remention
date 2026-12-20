import axios from 'axios';

import { WorkspaceId } from '../Workspace.types/WorkspaceId';

type RegenerateInviteCodeResponse = {
  type: 'success';
  data: { inviteCode: string };
};

/**
 * Replaces the workspace invite code (admin only). Old invite links stop working.
 */
export const regenerateInviteCode = async (workspaceId: WorkspaceId) => {
  try {
    const response = await axios.post<RegenerateInviteCodeResponse>(
      `/api/workspace/${workspaceId}/invite-code`
    );

    return response.data.data.inviteCode;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data) {
      const errorData = error.response.data as { message?: string };

      throw new Error(errorData.message || 'Failed to regenerate invite link');
    }

    throw new Error('Failed to regenerate invite link');
  }
};
