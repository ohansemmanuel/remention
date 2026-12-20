import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { SourceId } from '../Sources.types/SourceId';
import { SourceType } from '../Sources.types/SourceDTO';

export type DeleteSourceParams = {
  type: SourceType;
  sourceId: SourceId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};

export const deleteSource = async ({
  type,
  sourceId,
  projectId,
  workspaceId,
}: DeleteSourceParams): Promise<void> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!token) {
    throw new Error('Unauthorized');
  }

  await axios.delete(`/api/sources/${sourceId}?type=${type}`, {
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
    },
    data: {
      projectId,
      workspaceId,
    },
  });
};
