import axios from 'axios';
import { getAuth } from 'firebase/auth';
import { Label } from '../Label.types/Label';

type CreateLabelParams = {
  value: string;
  description?: string;
  color?: string;
  projectId: string;
};

export const createLabel = async ({
  value,
  color,
  description,
  projectId,
}: CreateLabelParams): Promise<Label> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.post<{ data: Label }>(
    `/api/project/${projectId}/labels`,
    { value, description, color },
    {
      headers: { Authorization: token ? `Bearer ${token}` : '' },
    }
  );

  return response.data.data;
};
