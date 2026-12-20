import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

type Params = {
  memberId?: string;
  workspaceId: WorkspaceId;
};

type SuccessResponse = {
  type: 'success';
  data: {
    memberId: string;
    workspaceId: WorkspaceId;
    accessibleProjectIds: ProjectId[];
  };
};

export async function getMemberProjectAccess({ memberId, workspaceId }: Params) {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!memberId) {
    return Promise.resolve({
      memberId: '',
      workspaceId,
      accessibleProjectIds: [],
    });
  }

  const response = await axios.get<SuccessResponse>(
    `/api/workspace/members/${memberId}/project-access?workspaceId=${workspaceId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return response.data.data;
}

type Options = Parameters<typeof getMemberProjectAccess>;

export const getMemberProjectAccessQueryKey = (options: Options) =>
  [QUERY_KEYS.MEMBER_PROJECT_ACCESS, ...(options || [])] as const;
