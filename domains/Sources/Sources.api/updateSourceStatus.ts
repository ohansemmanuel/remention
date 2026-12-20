import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { Source } from '../Sources.types/Source';
import { SourceId } from '../Sources.types/SourceId';
import { SourceStatus } from '../Sources.types/SourceDTO';

export type UpdateSourceStatusParams = {
  sourceId: SourceId;
  status: SourceStatus;
};

export const updateSourceStatus = async ({
  sourceId,
  status,
}: UpdateSourceStatusParams): Promise<Source> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  if (!token) {
    throw new Error('Unauthorized');
  }

  const response = await axios.patch<{ data: Source; message: string }>(
    `/api/sources/${sourceId}`,
    { status },
    {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    }
  );

  return response.data.data;
};
