import axios from 'axios';
import { getAuth } from 'firebase/auth';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { Label } from '../Label.types/Label';

type GetLabelsByWorkspaceParams = {
  workspaceId: WorkspaceId;
  projectId: string;
};

type GetLabelsByWorkspaceSuccess = {
  type: 'success';
  data: Label[];
};

export const getLabelsByWorkspace = async ({
  workspaceId,
  projectId,
}: GetLabelsByWorkspaceParams) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.get<GetLabelsByWorkspaceSuccess>(
    `/api/project/${projectId}/labels`,
    {
      params: { workspaceId },
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    }
  );

  return response.data;
};
