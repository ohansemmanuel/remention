import axios from 'axios';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

type Params = {
  memberId: UserId;
  workspaceId: WorkspaceId;
  projectIds: ProjectId[];
  token: string;
};

type SuccessResponse = {
  type: 'success';
  message: string;
  data: {
    memberId: UserId;
    workspaceId: WorkspaceId;
    accessibleProjectIds: ProjectId[];
  };
};

export async function updateMemberProjectAccess({
  memberId,
  workspaceId,
  projectIds,
  token,
}: Params) {
  return axios.patch<SuccessResponse>(
    `/api/workspace/members/${memberId}/project-access`,
    {
      workspaceId,
      projectIds,
    },
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }
  );
}
