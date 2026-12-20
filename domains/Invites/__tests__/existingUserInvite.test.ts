/**
 * @jest-environment node
 */
import axios from 'axios';
import { NextApiRequest, NextApiResponse } from 'next';

import handler from '../../../pages/api/invites/existing-user';
import { joinWorkspaceWithInvite } from '../Invites.api/joinWorkspaceWithInvite';

const mockInitializeUser = jest.fn();
const mockAddMember = jest.fn();
const mockVerifyIdToken = jest.fn();
const mockGetUserFromCookies = jest.fn();

jest.mock('@app/utils/initializeAuth', () => ({ initializeAuth: jest.fn() }));

jest.mock('next-firebase-auth', () => ({
  verifyIdToken: (...args: unknown[]) => mockVerifyIdToken(...args),
  getUserFromCookies: (...args: unknown[]) => mockGetUserFromCookies(...args),
}));

jest.mock('@app/domains/User/User.service', () => ({
  UserService: {
    initializeUser: (...args: unknown[]) => mockInitializeUser(...args),
    getUserByUid: async (uid: string) => ({
      uid,
      displayName: `Name of ${uid}`,
      email: `${uid}@example.com`,
      photoURL: null,
    }),
  },
}));

jest.mock('@app/domains/Workspace/Workspace.service', () => ({
  WorkspaceService: {
    getWorkspaceByInviteCode: async () => ({ type: 'success', workspace: { id: 'workspace-1' } }),
  },
}));

jest.mock('@app/domains/Workspace/Workspace.service/WorkspaceMemberService', () => ({
  WorkspaceMemberService: {
    getWorkspaceMemberships: async () => [],
    addMember: (...args: unknown[]) => mockAddMember(...args),
  },
}));

jest.mock('axios', () => ({ post: jest.fn() }));

const callRoute = async (headers: Record<string, string>) => {
  const req = { method: 'POST', headers, body: { inviteCode: 'invite-1' } };
  const res = {
    statusCode: 0,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
  };

  // Only the fields the route reads are provided
  await handler(req as unknown as NextApiRequest, res as unknown as NextApiResponse);

  return res;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockAddMember.mockResolvedValue({ type: 'success', id: 'member-1' });
  mockVerifyIdToken.mockImplementation(async (token: string) =>
    token === 'google-token' ? { id: 'google-user' } : Promise.reject(new Error('bad token'))
  );
  mockGetUserFromCookies.mockResolvedValue({ id: 'stale-cookie-user' });
});

describe('POST /api/invites/existing-user', () => {
  it('adds the Bearer token account, not a stale session cookie account', async () => {
    const res = await callRoute({ authorization: 'Bearer google-token' });

    expect(res.statusCode).toBe(200);
    expect(mockGetUserFromCookies).not.toHaveBeenCalled();
    expect(mockAddMember).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'google-user', workspaceId: 'workspace-1' })
    );
  });

  it('sets up only missing user data before adding a member', async () => {
    await callRoute({ authorization: 'Bearer google-token' });

    expect(mockInitializeUser).toHaveBeenCalledWith('google-user');
    expect(mockInitializeUser.mock.invocationCallOrder[0]).toBeLessThan(
      mockAddMember.mock.invocationCallOrder[0]
    );
  });

  it('rejects an invalid Bearer token instead of using the cookie', async () => {
    const res = await callRoute({ authorization: 'Bearer bad-token' });

    expect(res.statusCode).toBe(401);
    expect(mockAddMember).not.toHaveBeenCalled();
  });

  it('uses the session cookie when there is no Bearer token', async () => {
    await callRoute({});

    expect(mockAddMember).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'stale-cookie-user' })
    );
  });
});

describe('joinWorkspaceWithInvite', () => {
  it('posts the invite code to the existing-user route with the ID token', async () => {
    await joinWorkspaceWithInvite({ idToken: 'google-token', inviteCode: 'invite-1' });

    expect(axios.post).toHaveBeenCalledWith(
      '/api/invites/existing-user',
      { inviteCode: 'invite-1' },
      { headers: { Authorization: 'Bearer google-token' } }
    );
  });
});
