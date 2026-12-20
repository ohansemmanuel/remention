import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { CustomToneId } from '../CustomTone.types/CustomToneId';

type DeleteCustomToneParams = {
  id: CustomToneId;
  projectId: ProjectId;
};

export const deleteCustomTone = async ({ id, projectId }: DeleteCustomToneParams) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!token) {
    throw new Error('Unauthorized');
  }

  await axios.delete(`/api/tone/${id}?projectId=${projectId}`, {
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
    },
  });
};
