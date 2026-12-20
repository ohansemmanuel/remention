import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { Humaniser } from '../Humaniser.types/Humaniser';
import { HumaniserId } from '../Humaniser.types/HumaniserId';

export const getHumanisedContent = async (humaniserId: HumaniserId) => {
  const auth = getAuth();

  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!token) {
    throw new Error('Unauthorized');
  }

  const response = await axios.get<{ data: Humaniser; msg: string }>(
    `/api/humanizer/${humaniserId}`,
    {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    }
  );

  return response.data.data;
};
