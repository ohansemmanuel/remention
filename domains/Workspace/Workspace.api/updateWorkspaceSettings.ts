import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { WorkspaceId } from '../Workspace.types/WorkspaceId';
import { MentionPlatform } from '../../Mention/Mention.types/Mention';

type UpdateWorkspaceSettingsParams = {
  workspaceId: WorkspaceId;
  disabledPlatforms: MentionPlatform[];
};

export const updateWorkspaceSettings = async ({
  workspaceId,
  disabledPlatforms,
}: UpdateWorkspaceSettingsParams) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.patch(
    `/api/workspace/${workspaceId}`,
    { disabledPlatforms },
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data;
};
