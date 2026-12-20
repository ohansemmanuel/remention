import { useUser } from 'next-firebase-auth';
import { getAuthUserDetails } from '../User.utils/getAuthUserDetails';

export const isUserLoggedIn = () => {
  const user = useUser();

  const result = getAuthUserDetails(user);
  return result.type === 'logged-in-user';
};
