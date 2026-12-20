import { useUser } from 'next-firebase-auth';

import { useRouter } from 'next/router';
import { ROUTES } from '@app/constants/routes';
import { UserId } from '../User.types/UserId';
import { getAuthUserDetails } from '../User.utils/getAuthUserDetails';

/**
 * Only use this in logged in user flows
 * Will return NO_OP_USER_ID if the user is not logged in
 */
export const useLoggedInUser = <U = UserId>() => {
  const user = useUser();
  const router = useRouter();

  const result = getAuthUserDetails<U>(user);

  if (result.type === 'logged-out-user') {
    router.push(ROUTES.login);

    /***
     * This is a no-op user object that is returned when the user is not logged in.
     * Not ideal, but satisfies the type system.
     * TODO: if relevant, consumers could specifically handle this case
     */
    return {
      name: '',
      email: '',
      photoURL: '',
      type: 'logged-out-user',
      uid: 'NO_OP_USER_ID' as unknown as U,
    } as const;
  }

  return result;
};
