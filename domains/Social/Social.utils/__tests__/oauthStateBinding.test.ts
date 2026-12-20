/**
 * @jest-environment node
 */
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { OAuthStateService } from '../../Social.service/OAuthStateService';
import { browserNonceMatches, createBrowserNonce } from '../oauthBrowserBinding';

const store = new Map<string, unknown>();

jest.mock('@app/utils/redis', () => ({
  redis: {
    set: async (key: string, value: unknown) => {
      store.set(key, JSON.parse(JSON.stringify(value)));
      return 'OK';
    },
    getdel: async (key: string) => {
      const value = store.get(key) ?? null;
      store.delete(key);
      return value;
    },
  },
}));

const record = {
  platform: 'reddit',
  userId: 'user-1' as UserId,
  projectId: 'project-1' as ProjectId,
  workspaceId: 'workspace-1' as WorkspaceId,
} as const;

describe('browserNonceMatches', () => {
  it('matches only the nonce whose hash was stored', () => {
    const { nonce, nonceHash } = createBrowserNonce();

    expect(browserNonceMatches(nonce, nonceHash)).toBe(true);
    expect(browserNonceMatches(createBrowserNonce().nonce, nonceHash)).toBe(false);
    expect(browserNonceMatches(undefined, nonceHash)).toBe(false);
    expect(browserNonceMatches('', nonceHash)).toBe(false);
    expect(browserNonceMatches(nonce, 'not-a-hash')).toBe(false);
  });
});

describe('OAuthStateService browser binding', () => {
  beforeEach(() => store.clear());

  it('does not store the raw browser nonce', async () => {
    const { browserNonce } = await OAuthStateService.createState(record);

    expect(JSON.stringify([...store.values()])).not.toContain(browserNonce);
  });

  it('consumes the state when the cookie nonce matches', async () => {
    const { state, browserNonce } = await OAuthStateService.createState(record);

    await expect(
      OAuthStateService.consumeState({ state, platform: 'reddit', browserNonce })
    ).resolves.toEqual({ ...record, codeVerifier: undefined });
  });

  it('rejects a callback without the cookie', async () => {
    const { state } = await OAuthStateService.createState(record);

    await expect(
      OAuthStateService.consumeState({ state, platform: 'reddit', browserNonce: undefined })
    ).resolves.toBeNull();
  });

  it("rejects a state completed in another browser (attacker's state, victim's cookie)", async () => {
    const attacker = await OAuthStateService.createState(record);
    const victim = await OAuthStateService.createState({ ...record, userId: 'victim' as UserId });

    await expect(
      OAuthStateService.consumeState({
        state: attacker.state,
        platform: 'reddit',
        browserNonce: victim.browserNonce,
      })
    ).resolves.toBeNull();
  });

  it('is single use', async () => {
    const { state, browserNonce } = await OAuthStateService.createState(record);

    await OAuthStateService.consumeState({ state, platform: 'reddit', browserNonce });

    await expect(
      OAuthStateService.consumeState({ state, platform: 'reddit', browserNonce })
    ).resolves.toBeNull();
  });

  it('rejects a state issued for another platform', async () => {
    const { state, browserNonce } = await OAuthStateService.createState(record);

    await expect(
      OAuthStateService.consumeState({ state, platform: 'x', browserNonce })
    ).resolves.toBeNull();
  });
});
