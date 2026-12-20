import { User } from 'next-firebase-auth';
import { UserId } from '../User.types/UserId';
import { UserDetails } from '../User.types/UserDetails';

export const getAuthUserDetails = <U = UserId>(user: User): UserDetails<U> => {
  if (user.id) {
    return {
      name: user.displayName || '',
      photoURL: user.photoURL || '',
      email: user.email || '',
      uid: user.id as unknown as U,
      type: 'logged-in-user',
    };
  }

  return {
    uid: undefined,
    name: undefined,
    email: undefined,
    photoURL: undefined,
    type: 'logged-out-user',
  };
};
