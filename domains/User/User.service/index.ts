import { Logger } from 'tslog';
import { getAuth } from 'firebase-admin/auth';

import { isProductionDeployment } from '@app/utils/isProductionDeployment';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';

import { UserId } from '../User.types/UserId';
import { UserUsageService } from './UserUsageService';
import { UserActivationService } from './UserActivationService';

type CreateNewUserParams = {
  email: string;
  password: string;
  fullName: string;
};

initializeFirebaseAdmin();

const log = new Logger({ name: 'user-service' });

export class UserService {
  public static async createNewUser({ email, password, fullName }: CreateNewUserParams) {
    const auth = getAuth();
    const user = await auth.createUser({
      email,
      password,
      displayName: fullName,
    });

    await this.initializeUser(user.uid as UserId);

    /**
     * Treat all non production users as sandbox users
     */
    if (!isProductionDeployment()) {
      await auth.setCustomUserClaims(user.uid, {
        sandbox: true,
      });
    }

    return user;
  }

  /**
   * Sets up a new user. Every sign-up path calls it once the Firebase Auth user exists
   * (`createNewUser` for email sign-ups, `/api/auth/google/complete` for Google, and
   * `/api/invites/existing-user` for a Google account created to accept an invite).
   *
   * Safe to call for an existing user: documents that already exist (usage limits,
   * activation flags) are left untouched, and only a new user is identified in analytics.
   */
  public static async initializeUser(uid: UserId) {
    // Initialize user usage tracking
    const isNewUser = await UserUsageService.initializeUsage(uid);

    // Initialize user activation tracking
    await UserActivationService.initializeActivation(uid);

    if (isNewUser) {
      await this.identifyNewUser(uid);
    }
  }

  /**
   * Syncs a new user to server-side product analytics (June), when configured.
   * Never throws: analytics must not block a sign-up.
   */
  private static async identifyNewUser(uid: UserId) {
    if (sendServerProductAnalytics.isDevEnv()) {
      return;
    }

    try {
      const user = await getAuth().getUser(uid);

      await sendServerProductAnalytics.identifyUser({
        userId: uid,
        traits: {
          email: user.email,
          name: user.displayName,
          avatar: user.photoURL,
          signupSource: 'remention',
          subscriptionStatus: 'free_trial',
        },
      });

      await sendServerProductAnalytics.flush();
    } catch (error) {
      log.error('User analytics sync failed', { uid, error });
    }
  }

  public static async getUserByEmail(email: string) {
    const auth = getAuth();

    try {
      const user = await auth.getUserByEmail(email);
      return user;
    } catch (error) {
      if (error instanceof Error && 'code' in error && typeof error.code === 'string') {
        if (error.code === 'auth/user-not-found') {
          return null;
        }
      }

      console.error(error);
      return null;
    }
  }

  public static async getUserByUid(uid: string) {
    const auth = getAuth();

    try {
      const user = await auth.getUser(uid);
      return user;
    } catch (error) {
      if (error instanceof Error && 'code' in error && typeof error.code === 'string') {
        if (error.code === 'auth/user-not-found') {
          return null;
        }
      }

      console.error(error);
      return null;
    }
  }
}
