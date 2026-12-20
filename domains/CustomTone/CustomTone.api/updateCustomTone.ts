import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';

import { CustomTone } from '../CustomTone.types/CustomTone';
import { CustomToneId } from '../CustomTone.types/CustomToneId';

type UpdateCustomToneParams = {
  id: CustomToneId;
  projectId: ProjectId;
  name?: string;
  style?: string;
  summary?: string;
  userExamples?: string[];
};

export const updateCustomTone = async ({ id, ...params }: UpdateCustomToneParams) => {
  const auth = getAuth();

  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!token) {
    throw new Error('Unauthorized');
  }

  const response = await axios.patch<{ data: CustomTone; msg: string }>(`/api/tone/${id}`, params, {
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
    },
  });

  return response.data.data;
};
