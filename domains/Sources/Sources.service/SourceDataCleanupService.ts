import { Logger } from 'tslog';
import { cluster, parallel } from 'radash';
import { firestore } from 'firebase-admin';

import { getWorkspaceVectorNamespace } from '@app/utils/vectorDB';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { isFeatureEnabled, logFeatureDisabledOnce } from '@app/utils/features';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { SourceId } from '../Sources.types/SourceId';

const log = new Logger({ name: 'source-data-cleanup' });

/**
 * Firestore allows 500 writes per batch
 */
const BATCH_SIZE = 499;

/**
 * Firestore allows up to 30 values in an `in` filter
 */
const MAX_IN_FILTER_VALUES = 30;

initializeFirebaseAdmin();

/**
 * Deletes what a source leaves behind (documents, status tracking and vectors).
 * Runs in the `delete-source-data` and `delete-website-source-links` jobs, which
 * `SourcesService` enqueues when a source or some of its links are removed.
 * Both operations are idempotent, so they are safe to retry.
 */
export class SourceDataCleanupService {
  private static db = firestore();

  private static sourceDocumentsCollection = this.db.collection('source_documents');
  private static webSourceLinksStatusCollection = this.db.collection('web_source_links_status');
  private static textSourceBlocksStatusCollection = this.db.collection('text_source_blocks_status');

  private static async deleteDocuments(documents: firestore.QueryDocumentSnapshot[]) {
    const deletedCounts = await parallel(3, cluster(documents, BATCH_SIZE), async (batchDocs) => {
      const batch = this.db.batch();

      batchDocs.forEach((doc) => batch.delete(doc.ref));

      await batch.commit();

      return batchDocs.length;
    });

    return deletedCounts.reduce((total, count) => total + count, 0);
  }

  /**
   * Deletes vectors from the workspace namespace. Skipped when knowledge sources are not configured.
   */
  private static async deleteVectors(
    workspaceId: WorkspaceId,
    args: { prefix: string } | { filter: string }
  ) {
    if (!isFeatureEnabled('knowledgeSources')) {
      logFeatureDisabledOnce('knowledgeSources');
      return 0;
    }

    const { deleted } = await getWorkspaceVectorNamespace(workspaceId).delete(args);

    return deleted;
  }

  /**
   * Deletes all data of a deleted source (website or text)
   */
  public static async deleteSourceData(params: { sourceId: SourceId; workspaceId: WorkspaceId }) {
    const { sourceId, workspaceId } = params;

    const [sourceDocuments, webSourceLinksStatus, textSourceBlocksStatus] = await Promise.all([
      this.sourceDocumentsCollection.where('sourceId', '==', sourceId).get(),
      this.webSourceLinksStatusCollection.where('sourceId', '==', sourceId).get(),
      this.textSourceBlocksStatusCollection.where('sourceId', '==', sourceId).get(),
    ]);

    const documentsDeleted = await this.deleteDocuments([
      ...sourceDocuments.docs,
      ...webSourceLinksStatus.docs,
      ...textSourceBlocksStatus.docs,
    ]);

    const vectorsDeleted = await this.deleteVectors(workspaceId, { prefix: sourceId });

    log.info('Deleted source data', { sourceId, documentsDeleted, vectorsDeleted });

    return { documentsDeleted, vectorsDeleted };
  }

  /**
   * Deletes the data of links removed from a website source
   */
  public static async deleteWebsiteSourceLinksData(params: {
    sourceId: SourceId;
    workspaceId: WorkspaceId;
    urls: string[];
  }) {
    const { sourceId, workspaceId, urls } = params;

    const results = await parallel(2, cluster(urls, MAX_IN_FILTER_VALUES), async (urlBatch) => {
      const urlValues = urlBatch.map((url) => `'${url}'`).join(', ');

      const [vectorsDeleted, sourceDocuments, webSourceLinksStatus] = await Promise.all([
        this.deleteVectors(workspaceId, {
          filter: `url IN (${urlValues}) AND sourceId = '${sourceId}'`,
        }),
        this.sourceDocumentsCollection
          .where('sourceId', '==', sourceId)
          .where('url', 'in', urlBatch)
          .get(),
        this.webSourceLinksStatusCollection
          .where('sourceId', '==', sourceId)
          .where('url', 'in', urlBatch)
          .get(),
      ]);

      const documentsDeleted = await this.deleteDocuments([
        ...sourceDocuments.docs,
        ...webSourceLinksStatus.docs,
      ]);

      return { documentsDeleted, vectorsDeleted };
    });

    const totals = results.reduce(
      (total, result) => ({
        documentsDeleted: total.documentsDeleted + result.documentsDeleted,
        vectorsDeleted: total.vectorsDeleted + result.vectorsDeleted,
      }),
      { documentsDeleted: 0, vectorsDeleted: 0 }
    );

    log.info('Deleted website source links data', { sourceId, urls: urls.length, ...totals });

    return totals;
  }
}
