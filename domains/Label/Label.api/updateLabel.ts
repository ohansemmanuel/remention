import axios from 'axios';
import { getAuth } from 'firebase/auth';
import { Label } from '../Label.types/Label';

type UpdateLabelParams = {
  labelId: string;
  value?: string;
  description?: string;
  color?: string;
  projectId: string;
};

type UpdateLabelSuccess = {
  type: 'success';
  data?: Label;
};

export const updateLabel = async ({
  labelId,
  value,
  description,
  color,
  projectId,
}: UpdateLabelParams) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.patch<UpdateLabelSuccess>(
    `/api/project/${projectId}/labels`,
    { value, description, color },
    {
      headers: { Authorization: token ? `Bearer ${token}` : '' },
      params: { labelId },
    }
  );

  return response.data;
};
