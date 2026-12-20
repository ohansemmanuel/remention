import axios from 'axios';

type JoinWorkspaceWithInviteParams = {
  idToken: string;
  inviteCode: string;
};

/**
 * Adds the account the ID token belongs to (not whoever the session cookie names)
 * to the workspace behind the invite code. Works for email/password and Google
 * sign-ins, and never resets an existing account's usage or activation data.
 */
export const joinWorkspaceWithInvite = ({ idToken, inviteCode }: JoinWorkspaceWithInviteParams) =>
  axios.post(
    '/api/invites/existing-user',
    { inviteCode },
    { headers: { Authorization: `Bearer ${idToken}` } }
  );
