/**
 * @jest-environment node
 */
import { redisKeys } from '@app/constants/redisKeys';
import { SocialTokenService } from '@app/domains/Social/Social.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { IntegrationTokenService } from '../IntegrationToken.service';

type StoredDoc = Record<string, unknown>;

const mockCache = new Map<string, unknown>();
const mockCollections = new Map<string, StoredDoc[]>();

jest.mock('@app/utils/initializeFirebaseAdmin', () => ({
  initializeFirebaseAdmin: jest.fn(),
}));

jest.mock('@app/utils/redis', () => ({
  redis: {
    get: jest.fn(async (key: string) => mockCache.get(key) ?? null),
    set: jest.fn(async (key: string, value: unknown) => {
      mockCache.set(key, value);
    }),
    del: jest.fn(async (key: string) => {
      mockCache.delete(key);
    }),
  },
}));

/**
 * Minimal in-memory Firestore: equality `where` filters, `limit`, `get`, `add`
 * and `ref.update` / `ref.delete`
 */
jest.mock('firebase-admin', () => {
  type Filter = [string, unknown];

  const getDocs = (name: string) => {
    if (!mockCollections.has(name)) {
      mockCollections.set(name, []);
    }

    return mockCollections.get(name) ?? [];
  };

  const query = (name: string, filters: Filter[]) => ({
    where: (field: string, _op: string, value: unknown) =>
      query(name, [...filters, [field, value]]),
    limit: () => query(name, filters),
    get: async () => {
      const docs = getDocs(name);
      const matches = docs.filter((doc) => filters.every(([field, value]) => doc[field] === value));

      return {
        empty: matches.length === 0,
        docs: matches.map((doc) => ({
          data: () => ({ ...doc }),
          ref: {
            update: async (update: StoredDoc) => {
              Object.assign(doc, update);
            },
            delete: async () => {
              docs.splice(docs.indexOf(doc), 1);
            },
          },
        })),
      };
    },
  });

  return {
    firestore: () => ({
      collection: (name: string) => ({
        ...query(name, []),
        add: async (doc: StoredDoc) => {
          getDocs(name).push({ ...doc });
        },
      }),
    }),
  };
});

const workspaceId = 'workspace-1' as WorkspaceId;
const projectA = 'project-a' as ProjectId;
const projectB = 'project-b' as ProjectId;

const baseToken = {
  workspaceId,
  userId: 'user-1',
  platformUserId: 'shared-account',
  platformUserName: 'Shared account',
};

beforeEach(() => {
  mockCache.clear();
  mockCollections.clear();
});

describe('token cache keys', () => {
  it('include the project ID', () => {
    expect(redisKeys.social.token(projectA, 'x', 'acc')).not.toBe(
      redisKeys.social.token(projectB, 'x', 'acc')
    );
    expect(redisKeys.integration.token(projectA, 'slack', 'team')).not.toBe(
      redisKeys.integration.token(projectB, 'slack', 'team')
    );
  });
});

describe('SocialTokenService with one account connected to several projects', () => {
  const saveFor = (projectId: ProjectId, accessToken: string) =>
    SocialTokenService.saveToken({
      ...baseToken,
      projectId,
      accessToken,
      platform: 'reddit',
    } as never);

  const getFor = (projectId: ProjectId) =>
    SocialTokenService.getToken({
      projectId,
      workspaceId,
      platform: 'reddit',
      platformUserId: baseToken.platformUserId,
    });

  it("returns each project's own token, cached per project", async () => {
    await saveFor(projectA, 'token-a');
    await saveFor(projectB, 'token-b');

    await expect(getFor(projectA)).resolves.toMatchObject({ projectId: projectA });
    await expect(getFor(projectB)).resolves.toMatchObject({ projectId: projectB });

    expect(mockCache.get(redisKeys.social.token(projectA, 'reddit', 'shared-account'))).toEqual(
      expect.objectContaining({ accessToken: 'token-a' })
    );
    expect(mockCache.get(redisKeys.social.token(projectB, 'reddit', 'shared-account'))).toEqual(
      expect.objectContaining({ accessToken: 'token-b' })
    );
  });

  it("deleting one project's token leaves the other project's token (and cache) alone", async () => {
    await saveFor(projectA, 'token-a');
    await saveFor(projectB, 'token-b');
    await getFor(projectA);
    await getFor(projectB);

    await SocialTokenService.deleteToken({
      workspaceId,
      projectId: projectA,
      platform: 'reddit',
      platformUserId: baseToken.platformUserId,
    });

    await expect(getFor(projectA)).resolves.toBeNull();
    await expect(getFor(projectB)).resolves.toMatchObject({ accessToken: 'token-b' });
  });

  it('re-reads Firestore when the cached token belongs to another project', async () => {
    await saveFor(projectB, 'token-b');

    mockCache.set(redisKeys.social.token(projectB, 'reddit', 'shared-account'), {
      ...baseToken,
      projectId: projectA,
      accessToken: 'token-a',
    });

    await expect(getFor(projectB)).resolves.toMatchObject({
      projectId: projectB,
      accessToken: 'token-b',
    });
  });
});

describe('IntegrationTokenService with one server connected to several projects', () => {
  const getFor = (projectId: ProjectId) =>
    IntegrationTokenService.getToken({
      projectId,
      workspaceId,
      platform: 'discord',
      platformUserId: baseToken.platformUserId,
    });

  it("returns each project's own token after updates in another project", async () => {
    await IntegrationTokenService.saveToken({
      ...baseToken,
      projectId: projectA,
      platform: 'discord',
    } as never);
    await IntegrationTokenService.saveToken({
      ...baseToken,
      projectId: projectB,
      platform: 'discord',
    } as never);

    await getFor(projectA);
    await getFor(projectB);

    await IntegrationTokenService.updateToken({
      workspaceId,
      projectId: projectB,
      platform: 'discord',
      platformUserId: baseToken.platformUserId,
      newToken: { platformUserName: 'Renamed in B' },
    });

    await expect(getFor(projectA)).resolves.toMatchObject({
      projectId: projectA,
      platformUserName: 'Shared account',
    });
    await expect(getFor(projectB)).resolves.toMatchObject({
      projectId: projectB,
      platformUserName: 'Renamed in B',
    });
  });

  it('re-reads Firestore when the cached token belongs to another workspace', async () => {
    await IntegrationTokenService.saveToken({
      ...baseToken,
      projectId: projectA,
      platform: 'discord',
    } as never);

    mockCache.set(redisKeys.integration.token(projectA, 'discord', 'shared-account'), {
      ...baseToken,
      projectId: projectA,
      workspaceId: 'other-workspace',
    });

    await expect(getFor(projectA)).resolves.toMatchObject({ workspaceId });
  });
});
