import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { getFeatureDisabledErrorMessage } from '@app/domains/Features/Features.utils/getFeatureDisabledErrorMessage';

import { CustomTone } from '../CustomTone.types/CustomTone';

type CreateCustomToneParams = {
  projectId: ProjectId;
  workspaceId: WorkspaceId;
} & (
  | {
      text: string;
    }
  | {
      urls: string[];
    }
);

export const createCustomTone = async (params: CreateCustomToneParams) => {
  const auth = getAuth();

  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!token) {
    throw new Error('Unauthorized');
  }

  try {
    const response = await axios.post<{ data: CustomTone; msg: string }>('/api/tone', params, {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    });

    return response.data.data;
  } catch (error) {
    const featureDisabledMessage = getFeatureDisabledErrorMessage(error);

    if (featureDisabledMessage) {
      throw new Error(featureDisabledMessage);
    }

    throw error;
  }
};
