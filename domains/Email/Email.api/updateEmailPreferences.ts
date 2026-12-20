import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { EmailDigestFrequency } from '../Email.types/EmailPreferences';

export const updateEmailPreferences = async ({
  frequency,
}: {
  frequency: EmailDigestFrequency;
}): Promise<{ success: boolean; message: string }> => {
  const auth = getAuth();

  if (!auth.currentUser) {
    throw new Error('User must be authenticated to update email preferences');
  }

  const token = await auth.currentUser.getIdToken();

  const response = await axios.put<{
    type: string;
    message: string;
  }>(
    '/api/user/email-preferences',
    {
      frequency,
    },
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  return {
    success: response.data.type === 'success',
    message: response.data.message,
  };
};
