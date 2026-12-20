import { UserId } from './UserId';

export type UserDetails<U = UserId> =
  | {
      uid: U;
      name: string; // required during sign up
      email: string; // required during signup
      photoURL?: string;
      type: 'logged-in-user';
    }
  | {
      uid?: U;
      name?: string;
      email?: string;
      photoURL?: string;
      type: 'logged-out-user';
    };
