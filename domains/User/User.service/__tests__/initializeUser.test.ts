/**
 * @jest-environment node
 */
import { UserId } from '@app/domains/User/User.types/UserId';

import { UserService } from '..';

const mockDocs = new Map<string, Record<string, unknown>>();
const mockIdentifyUser = jest.fn();

jest.mock('@app/utils/initializeFirebaseAdmin', () => ({
  initializeFirebaseAdmin: jest.fn(),
}));

jest.mock('@app/utils/redis', () => ({
  redis: { get: jest.fn(), set: jest.fn(), del: jest.fn() },
}));

jest.mock('@app/utils/sendServerProductAnalytics', () => ({
  sendServerProductAnalytics: {
    isDevEnv: () => false,
    flush: jest.fn(),
    identifyUser: (...args: unknown[]) => mockIdentifyUser(...args),
  },
}));

jest.mock('firebase-admin/auth', () => ({
  getAuth: () => ({
    getUser: async (uid: string) => ({ uid, email: `${uid}@example.com` }),
  }),
}));

jest.mock('firebase-admin/firestore', () => ({
  Timestamp: { now: () => 'now' },
}));

// Firestore `create` semantics: fails with ALREADY_EXISTS (code 6) when the doc exists
jest.mock('firebase-admin', () => ({
  firestore: () => ({
    collection: (collection: string) => ({
      doc: (id: string) => ({
        create: async (data: Record<string, unknown>) => {
          const path = `${collection}/${id}`;

          if (mockDocs.has(path)) {
            throw Object.assign(new Error('Document already exists'), { code: 6 });
          }

          mockDocs.set(path, data);
        },
      }),
    }),
  }),
}));

const userId = 'user-1' as UserId;

beforeEach(() => {
  mockDocs.clear();
  mockIdentifyUser.mockReset();
});

describe('UserService.initializeUser', () => {
  it('creates usage and activation for a new user and identifies them', async () => {
    await UserService.initializeUser(userId);

    expect(mockDocs.get(`user_usage/${userId}`)).toMatchObject({ userId, currentWorkspaces: 0 });
    expect(mockDocs.get(`user_activation/${userId}`)).toMatchObject({
      userId,
      hasFirstLogin: false,
    });
    expect(mockIdentifyUser).toHaveBeenCalledTimes(1);
  });

  it("never overwrites an existing user's usage limits or activation flags", async () => {
    const usage = { userId, currentWorkspaces: 3, maxWorkspaces: 50 };
    const activation = { userId, hasFirstLogin: true, hasFirstReplyPost: true };

    mockDocs.set(`user_usage/${userId}`, usage);
    mockDocs.set(`user_activation/${userId}`, activation);

    await UserService.initializeUser(userId);

    expect(mockDocs.get(`user_usage/${userId}`)).toBe(usage);
    expect(mockDocs.get(`user_activation/${userId}`)).toBe(activation);
    expect(mockIdentifyUser).not.toHaveBeenCalled();
  });

  it('fills in only the missing document', async () => {
    const usage = { userId, currentWorkspaces: 3, maxWorkspaces: 50 };

    mockDocs.set(`user_usage/${userId}`, usage);

    await UserService.initializeUser(userId);

    expect(mockDocs.get(`user_usage/${userId}`)).toBe(usage);
    expect(mockDocs.get(`user_activation/${userId}`)).toMatchObject({ hasFirstLogin: false });
  });
});
