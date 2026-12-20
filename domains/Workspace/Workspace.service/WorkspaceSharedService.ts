import { firestore } from 'firebase-admin';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';

import { WorkspaceId } from '../Workspace.types/WorkspaceId';
import { WorkspaceDTO } from '../Workspace.types/WorkspaceDTO';
import { withResolvedSubscription } from '../Workspace.utils/resolveWorkspaceSubscription';
import { mapWorkspaceDTOToWorkspace } from '../Workspace.utils/mapWorkspaceDTOToWorkspace';

initializeFirebaseAdmin();

export class WorkspaceSharedService {
  private static db = firestore();

  public static collection = this.db.collection('workspaces');

  public static async getWorkspaceById(workspaceId: WorkspaceId) {
    const workspace = await wrapRedis(redisKeys.workspace.byId(workspaceId), async () => {
      const doc = await this.collection.doc(workspaceId).get();
      return doc.exists ? mapWorkspaceDTOToWorkspace(doc.data() as WorkspaceDTO) : null;
    });

    /**
     * Resolve after the cache: it holds the stored (unresolved) subscription,
     * possibly cached before BILLING_ENABLED changed.
     */
    return workspace ? withResolvedSubscription(workspace) : null;
  }
}
