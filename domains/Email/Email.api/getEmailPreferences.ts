import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';

import { UserEmailPreferences } from '../Email.types/EmailPreferences';

export const getEmailPreferences = async (): Promise<UserEmailPreferences> => {
  const auth = getAuth();

  if (!auth.currentUser) {
    throw new Error('User must be authenticated to get email preferences');
  }

  const token = await auth.currentUser.getIdToken();

  const response = await axios.get<{
    type: string;
    data: UserEmailPreferences;
  }>('/api/user/email-preferences', {
    headers: { Authorization: `Bearer ${token}` },
  });

  return response.data.data;
};

export const getEmailPreferencesQueryKey = () => [QUERY_KEYS.EMAIL_PREFERENCES] as const;
