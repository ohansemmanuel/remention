import { object, string } from 'yup';
import { randomBytes } from 'crypto';

import { redis } from '@app/utils/redis';
import { redisKeys } from '@app/constants/redisKeys';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { createPkcePair } from '../Social.utils/createPkcePair';
import { browserNonceMatches, createBrowserNonce } from '../Social.utils/oauthBrowserBinding';

export const OAUTH_STATE_PLATFORMS = ['x', 'reddit', 'slack', 'discord'] as const;

export type OAuthStatePlatform = (typeof OAUTH_STATE_PLATFORMS)[number];

export type OAuthStateRecord = {
  userId: UserId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  platform: OAuthStatePlatform;
  /**
   * PKCE verifier for providers that require PKCE (X); used in the token exchange
   */
  codeVerifier?: string;
};

type StoredOAuthStateRecord = OAuthStateRecord & {
  /**
   * SHA-256 of the nonce in the browser-binding cookie set when the state was issued
   */
  browserNonceHash: string;
};

type CreateOAuthStateResult = {
  state: string;
  /**
   * S256 PKCE challenge to send to the provider, or null when the platform doesn't use PKCE
   */
  codeChallenge: string | null;
  /**
   * Set as an HttpOnly cookie on the browser that starts the flow; never sent to the provider
   */
  browserNonce: string;
};

/**
 * Providers whose OAuth flow requires PKCE
 */
const PKCE_PLATFORMS: OAuthStatePlatform[] = ['x'];

/**
 * Long enough to sign in to the provider, short enough that a leaked state is useless
 */
const OAUTH_STATE_TTL_SECONDS = 60 * 15;
const OAUTH_STATE_PATTERN = /^[a-f0-9]{48}$/;

const storedStateSchema = object({
  userId: string().required(),
  projectId: string().required(),
  workspaceId: string().required(),
  platform: string().oneOf(OAUTH_STATE_PLATFORMS).required(),
  codeVerifier: string().optional(),
  browserNonceHash: string().required(),
});

/**
 * OAuth `state` for connecting social accounts and integrations.
 *
 * The state sent to the provider is a random nonce; who is connecting and to which
 * project is stored server-side when a signed-in user (with access to the project)
 * starts the flow. The callback consumes it once, so a callback can't be forged
 * or replayed to attach tokens to someone else's project.
 * For PKCE providers it also keeps a fresh code verifier for each attempt.
 */
export class OAuthStateService {
  static async createState(
    record: Omit<OAuthStateRecord, 'codeVerifier'>
  ): Promise<CreateOAuthStateResult> {
    const nonce = randomBytes(24).toString('hex');
    const browserBinding = createBrowserNonce();
    const pkce = PKCE_PLATFORMS.includes(record.platform) ? createPkcePair() : null;

    const storedRecord: StoredOAuthStateRecord = {
      ...record,
      browserNonceHash: browserBinding.nonceHash,
      ...(pkce ? { codeVerifier: pkce.codeVerifier } : {}),
    };

    await redis.set(redisKeys.oauth.state(nonce), storedRecord, { ex: OAUTH_STATE_TTL_SECONDS });

    return {
      state: nonce,
      browserNonce: browserBinding.nonce,
      codeChallenge: pkce?.codeChallenge ?? null,
    };
  }

  /**
   * Returns the stored record and deletes it, or null when the state is unknown,
   * expired, already used, was issued for another platform or was issued to another
   * browser (`browserNonce` is the value of the binding cookie on the callback request)
   */
  static async consumeState({
    state,
    platform,
    browserNonce,
  }: {
    state: string | string[] | undefined;
    platform: OAuthStatePlatform;
    browserNonce: string | undefined;
  }): Promise<OAuthStateRecord | null> {
    const nonce = Array.isArray(state) ? state[0] : state;

    if (!nonce || !OAUTH_STATE_PATTERN.test(nonce)) {
      return null;
    }

    const storedState = await redis.getdel<unknown>(redisKeys.oauth.state(nonce));

    if (!storedState || !storedStateSchema.isValidSync(storedState)) {
      return null;
    }

    const record = storedStateSchema.validateSync(storedState, { stripUnknown: true });

    if (record.platform !== platform) {
      return null;
    }

    if (!browserNonceMatches(browserNonce, record.browserNonceHash)) {
      return null;
    }

    return {
      platform: record.platform,
      codeVerifier: record.codeVerifier,
      userId: record.userId as UserId,
      projectId: record.projectId as ProjectId,
      workspaceId: record.workspaceId as WorkspaceId,
    };
  }
}
