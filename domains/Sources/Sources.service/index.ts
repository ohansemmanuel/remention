import { Logger } from 'tslog';
import { Client } from '@upstash/workflow';
import { firestore } from 'firebase-admin';

import { getAppUrl } from '@app/constants/app';
import { wrapRedis } from '@app/utils/wrapRedis';
import { enqueueJob } from '@app/utils/enqueueJob';
import { redisKeys } from '@app/constants/redisKeys';
import { assertNever } from '@app/utils/assertNever';
import { UserId } from '@app/domains/User/User.types/UserId';
import { getCustomNanoId } from '@app/utils/getCustomNanoId';
import { redis, deleteKeysByPattern } from '@app/utils/redis';
import { normaliseUniqueURL } from '@app/utils/normaliseUniqueURL';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { Source } from '../Sources.types/Source';
import { SourceId } from '../Sources.types/SourceId';
import { createSourceId } from '../Sources.utils/createSourceId';
import { transformWebSourceUrl } from '../Sources.utils/transformWebSourceUrl';
import { WebSourceLinkStat } from '../Sources.types/WebSourceLinkStat';
import { TextSourceBlockStat } from '../Sources.types/TextSourceBlockStat';
import { WebSourceLinkStatDTO } from '../Sources.types/WebSourceLinkStatDTO';
import { TextSourceBlockStatDTO } from '../Sources.types/TextSourceBlockStatDTO';
import { SourceDocument, SourceDocumentDTO } from '../Sources.types/SourceDocument';
import { createTextSourceDocumentUrl } from '../Sources.utils/createTextSourceDocumentUrl';
import {
  SourceDTO,
  SourceType,
  SourceStatus,
  TextSourceData,
  WebsiteSourceData,
} from '../Sources.types/SourceDTO';

const log = new Logger({ name: 'sources-service' });

const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

const API_ENDPOINT = getAppUrl();

initializeFirebaseAdmin();

export class SourcesService {
  private static db = firestore();
  private static collection = this.db.collection('sources');
  private static sourceDocumentsCollection = this.db.collection('source_documents');
  private static webSourceLinksStatusCollection = this.db.collection('web_source_links_status');
  private static textSourceBlocksStatusCollection = this.db.collection('text_source_blocks_status');

  private static mapSourceDTOToSource(dto: SourceDTO): Source {
    return {
      ...dto,
      createdAt: dto.createdAt.toMillis(),
      updatedAt: dto.updatedAt.toMillis(),
    };
  }

  public static async createWebsiteSource({
    links,
    title,
    description,
    projectId,
    workspaceId,
    userId,
    workflowType = 'extract',
  }: {
    links: { url: string }[];
    title: string;
    description?: string;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    userId: UserId;
    workflowType?: 'extract' | 'crawl';
  }): Promise<Source> {
    log.info('Creating website source', {
      projectId,
      workspaceId,
      userId,
      workflowType,
      linksCount: links.length,
    });

    if (workflowType === 'crawl' && links.length !== 1) {
      throw new Error('Crawl workflow requires exactly one URL');
    }

    const now = firestore.Timestamp.now();
    const sourceId = createSourceId('website');

    const websiteData: WebsiteSourceData = {
      links: links.map((l) => ({ url: transformWebSourceUrl(l.url) })),
      title,
      description,
    };

    const sourceDTO: SourceDTO = {
      id: sourceId,
      type: 'website',
      status: 'processing',
      data: websiteData,
      projectId,
      workspaceId,
      createdBy: userId,
      createdAt: now,
      updatedAt: now,
    };

    await Promise.all([
      this.collection.doc(sourceId).set(sourceDTO),
      this.invalidateProjectSourcesCache(projectId, 'website'),
    ]);

    const workflowUrl =
      workflowType === 'crawl'
        ? `${API_ENDPOINT}/api/sources/workflow/web-crawl`
        : `${API_ENDPOINT}/api/sources/workflow/web`;

    const workflowBody =
      workflowType === 'crawl'
        ? {
            sourceId,
            projectId,
            workspaceId,
            url: links[0].url,
          }
        : {
            sourceId,
            projectId,
            workspaceId,
            links: links.map((l) => l.url),
          };

    try {
      await upstashWorkflowClient.trigger({
        url: workflowUrl,
        body: workflowBody,
        retries: 3,
      });
    } catch (triggerError) {
      log.error('Failed to trigger workflow, marking source as error', {
        sourceId,
        projectId,
        error: triggerError,
      });

      await this.updateSourceStatus({
        sourceId,
        projectId,
        type: 'website',
        status: 'error',
      }).catch((statusError) => {
        log.error('Failed to update source status after trigger failure', {
          sourceId,
          statusError,
        });
      });

      throw triggerError;
    }

    log.info('Website source created and workflow triggered', {
      userId,
      sourceId,
      projectId,
      workspaceId,
      workflowType,
    });

    return this.mapSourceDTOToSource(sourceDTO);
  }

  public static async createTextSource({
    blocks,
    title,
    description,
    projectId,
    workspaceId,
    userId,
  }: {
    blocks: { content: string }[];
    title: string;
    description?: string;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    userId: UserId;
  }): Promise<Source> {
    log.info('Creating text source', { projectId, workspaceId, userId });

    const now = firestore.Timestamp.now();
    const sourceId = createSourceId('text');

    const blocksWithIds = blocks.map((block) => ({
      content: block.content,
      id: `blk_${getCustomNanoId(12)}`,
    }));

    const textData: TextSourceData = {
      blocks: blocksWithIds.map((block) => ({ id: block.id })),
      title,
      description,
    };

    const sourceDTO: SourceDTO = {
      id: sourceId,
      type: 'text',
      status: 'processing',
      data: textData,
      projectId,
      workspaceId,
      createdBy: userId,
      createdAt: now,
      updatedAt: now,
    };

    await Promise.all([
      this.collection.doc(sourceId).set(sourceDTO),
      this.invalidateProjectSourcesCache(projectId, 'text'),
    ]);

    await upstashWorkflowClient.trigger({
      url: `${API_ENDPOINT}/api/sources/workflow/text`,
      body: {
        blocks: blocksWithIds,
        sourceId,
        projectId,
        workspaceId,
      },
      retries: 3,
    });

    log.info('Text source created and workflow triggered', {
      userId,
      sourceId,
      projectId,
      workspaceId,
    });

    return this.mapSourceDTOToSource(sourceDTO);
  }

  public static async getSourceById(sourceId: SourceId) {
    const cacheKey = redisKeys.source.byId(sourceId);

    return wrapRedis(
      cacheKey,
      async () => {
        const snapshot = await this.collection.doc(sourceId).get();

        if (!snapshot.exists) {
          return {
            type: 'source_not_found',
          } as const;
        }

        return {
          type: 'success',
          data: this.mapSourceDTOToSource(snapshot.data() as SourceDTO),
        } as const;
      },
      { expireIn: 60 * 60 * 24, skipCacheIfEmpty: 'data' }
    );
  }

  public static async getSourcesByProjectId(
    projectId: ProjectId,
    type: SourceType,
    status?: SourceStatus
  ): Promise<Source[]> {
    const cacheKey = redisKeys.source.byProjectId(projectId, type, status);

    return wrapRedis(
      cacheKey,
      async () => {
        let query = this.collection.where('projectId', '==', projectId).where('type', '==', type);

        if (status) {
          query = query.where('status', '==', status);
        }

        const snapshot = await query.orderBy('createdAt', 'desc').get();

        return snapshot.docs.map((doc) => this.mapSourceDTOToSource(doc.data() as SourceDTO));
      },
      { expireIn: 24 * 60 * 60 }
    );
  }

  public static async updateSourceStatus(params: {
    sourceId: SourceId;
    status: 'ready' | 'processing' | 'error';
    projectId: ProjectId;
    type: SourceType;
  }): Promise<void> {
    const { sourceId, status, projectId, type } = params;

    await this.collection.doc(sourceId).update({
      status,
      updatedAt: firestore.Timestamp.now(),
    });

    await Promise.all([
      this.invalidateSourceCache(sourceId),
      this.invalidateProjectSourcesCache(projectId, type),
    ]);
  }

  public static async updateWebsiteSource({
    sourceId,
    projectId,
    workspaceId,
    data,
    skipWorkflowTrigger = false,
  }: {
    sourceId: SourceId;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    data: {
      title?: string;
      description?: string;
      addLinks?: { url: string }[];
      removeLinks?: { url: string }[];
    };
    skipWorkflowTrigger?: boolean;
  }) {
    log.info('Updating website source', { sourceId, data });

    const currentSourceResult = await this.getSourceById(sourceId);

    switch (currentSourceResult.type) {
      case 'source_not_found':
        return { type: 'source_not_found' } as const;

      case 'success':
        break;

      default:
        return assertNever(currentSourceResult);
    }

    const currentSource = currentSourceResult.data;

    if (currentSource.type !== 'website') {
      throw new Error('Source is not a website source');
    }

    const currentData = currentSource.data;
    const now = firestore.Timestamp.now();

    const linksToAdd = (data.addLinks || []).map((link) => ({
      url: transformWebSourceUrl(link.url),
    }));
    const linksToRemove = (data.removeLinks || []).map((link) => ({
      url: transformWebSourceUrl(link.url),
    }));
    const linksToRemoveList = linksToRemove.map((link) => link.url);

    let updatedLinks = currentData.links.map((link) => ({
      ...link,
      url: transformWebSourceUrl(link.url),
    }));

    if (linksToRemove.length > 0) {
      updatedLinks = updatedLinks.filter((link) => !linksToRemoveList.includes(link.url));
    }

    let uniqueLinksToAdd: { url: string }[] = [];

    // Add new links (avoiding duplicates)
    if (linksToAdd.length > 0) {
      const existingUrls = updatedLinks.map((link) => normaliseUniqueURL(link.url));

      uniqueLinksToAdd = linksToAdd.filter(
        (link) => !existingUrls.includes(normaliseUniqueURL(link.url))
      );

      updatedLinks = [...updatedLinks, ...uniqueLinksToAdd];
    }

    const updatedData: WebsiteSourceData = {
      ...currentData,
      links: updatedLinks,
    };

    if (data.title !== undefined) {
      updatedData.title = data.title;
    }

    if (data.description !== undefined) {
      updatedData.description = data.description;
    }

    const updateData: Partial<SourceDTO> = {
      data: updatedData,
      updatedAt: now,
    };

    await this.collection.doc(sourceId).update(updateData);

    if (linksToRemove.length > 0) {
      await enqueueJob({
        job: 'delete-website-source-links',
        body: { sourceId, workspaceId, urls: linksToRemoveList },
      });
    }

    if (uniqueLinksToAdd.length > 0 && !skipWorkflowTrigger) {
      await upstashWorkflowClient.trigger({
        url: `${API_ENDPOINT}/api/sources/workflow/web`,
        body: {
          sourceId,
          projectId,
          workspaceId,
          links: uniqueLinksToAdd.map((link) => link.url),
        },
        retries: 3,
      });
    }

    await Promise.all([
      this.invalidateSourceCache(sourceId),
      this.invalidateProjectSourcesCache(projectId, 'website'),
    ]);

    log.info('Website source updated successfully', {
      sourceId,
      addedLinksCount: uniqueLinksToAdd.length,
      removedLinksCount: linksToRemove.length,
    });

    return {
      type: 'success',
      addedLinks: uniqueLinksToAdd,
      removedLinks: linksToRemove,
    } as const;
  }

  public static async updateTextSource({
    sourceId,
    projectId,
    workspaceId,
    data,
  }: {
    sourceId: SourceId;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    data: {
      title?: string;
      description?: string;
      addBlocks?: { content: string }[];
    };
  }): Promise<
    | { type: 'source_not_found' }
    | {
        type: 'success';
        addedBlocks: { id: string }[];
      }
  > {
    log.info('Updating text source', { sourceId, data });

    const currentSourceResult = await this.getSourceById(sourceId);

    switch (currentSourceResult.type) {
      case 'source_not_found':
        return { type: 'source_not_found' };

      case 'success':
        break;

      default:
        return assertNever(currentSourceResult);
    }

    const currentSource = currentSourceResult.data;

    if (currentSource.type !== 'text') {
      throw new Error('Source is not a text source');
    }

    const currentData = currentSource.data;
    const now = firestore.Timestamp.now();

    const blocksToAdd = data.addBlocks || [];

    const newBlocks = blocksToAdd.map((block) => ({
      content: block.content,
      id: `blk_${getCustomNanoId(12)}`,
    }));

    const updatedBlocks = [...currentData.blocks, ...newBlocks.map((block) => ({ id: block.id }))];

    const updatedData: TextSourceData = {
      ...currentData,
      blocks: updatedBlocks,
    };

    if (data.title !== undefined) {
      updatedData.title = data.title;
    }

    if (data.description !== undefined) {
      updatedData.description = data.description;
    }

    const updateData: Partial<SourceDTO> = {
      data: updatedData,
      updatedAt: now,
    };

    await this.collection.doc(sourceId).update(updateData);

    if (newBlocks.length > 0) {
      await upstashWorkflowClient.trigger({
        url: `${API_ENDPOINT}/api/sources/workflow/text`,
        body: {
          blocks: newBlocks,
          sourceId,
          projectId,
          workspaceId,
        },
        retries: 3,
      });
    }

    await Promise.all([
      this.invalidateSourceCache(sourceId),
      this.invalidateProjectSourcesCache(projectId, 'text'),
    ]);

    log.info('Text source updated successfully', {
      sourceId,
      addedBlocksCount: newBlocks.length,
    });

    return {
      type: 'success',
      addedBlocks: newBlocks.map((block) => ({ id: block.id })),
    };
  }

  public static async deleteSource(params: {
    sourceId: SourceId;
    projectId: ProjectId;
    type: SourceType;
    workspaceId: WorkspaceId;
  }): Promise<void> {
    const { sourceId, projectId, type, workspaceId } = params;

    await this.collection.doc(sourceId).delete();

    /**
     * Documents, status tracking and vectors are deleted in the background
     */
    await enqueueJob({ job: 'delete-source-data', body: { sourceId, workspaceId } });

    await Promise.all([
      this.invalidateSourceCache(sourceId),
      this.invalidateProjectSourcesCache(projectId, type),
    ]);
  }

  public static async saveWebsiteSourceDocuments({
    sourceId,
    projectId,
    workspaceId,
    documents,
  }: {
    sourceId: SourceId;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    documents: {
      url: string;
      title: string;
      summary: string;
      content: string;
    }[];
  }): Promise<void> {
    const batch = this.db.batch();
    const now = firestore.Timestamp.now();

    documents.forEach((doc) => {
      const docRef = this.sourceDocumentsCollection.doc();

      const dto: SourceDocumentDTO = {
        id: docRef.id,
        sourceId,
        projectId,
        workspaceId,
        url: doc.url,
        createdAt: now,
        updatedAt: now,
        type: 'website',
        title: doc.title,
        summary: doc.summary,
        content: doc.content,
      };

      batch.set(docRef, dto);
    });

    await batch.commit();
  }

  public static async saveTextSourceDocuments({
    sourceId,
    projectId,
    workspaceId,
    documents,
  }: {
    sourceId: SourceId;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    documents: {
      blockId: string;
      title: string;
      summary: string;
      content: string;
    }[];
  }): Promise<void> {
    const batch = this.db.batch();
    const now = firestore.Timestamp.now();

    documents.forEach((doc) => {
      const docRef = this.sourceDocumentsCollection.doc();

      const dto: SourceDocumentDTO = {
        id: docRef.id,
        type: 'text',
        sourceId,
        projectId,
        workspaceId,
        url: createTextSourceDocumentUrl(doc.blockId),
        title: doc.title,
        summary: doc.summary,
        content: doc.content,
        createdAt: now,
        updatedAt: now,
      };

      batch.set(docRef, dto);
    });

    await batch.commit();
  }

  public static async getWebsiteSourceDocumentByUrl({
    sourceId,
    url,
  }: {
    sourceId: SourceId;
    url: string;
  }) {
    const snapshot = await this.sourceDocumentsCollection
      .where('sourceId', '==', sourceId)
      .where('url', '==', url)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return { type: 'not_found' } as const;
    }

    const data = this.mapSourceDocumentDTO(snapshot.docs[0].data() as SourceDocumentDTO);

    return {
      type: 'success',
      data,
    } as const;
  }

  public static async getTextSourceDocumentByBlockId({
    sourceId,
    blockId,
  }: {
    sourceId: SourceId;
    blockId: string;
  }): Promise<{ type: 'not_found' } | { type: 'success'; data: SourceDocument }> {
    const snapshot = await this.sourceDocumentsCollection
      .where('sourceId', '==', sourceId)
      .where('url', '==', createTextSourceDocumentUrl(blockId))
      .limit(1)
      .get();

    if (snapshot.empty) {
      return { type: 'not_found' };
    }

    const data = this.mapSourceDocumentDTO(snapshot.docs[0].data() as SourceDocumentDTO);

    return {
      type: 'success',
      data,
    };
  }

  public static async updateWebSourceLinkStatus({
    sourceId,
    updates,
  }: {
    sourceId: SourceId;
    updates: Array<{
      url: string;
      status: WebSourceLinkStatDTO['status'];
      error?: string;
      title?: string;
    }>;
  }): Promise<void> {
    if (updates.length === 0) {
      return;
    }

    // Normalize URLs to ensure consistency (remove trailing slashes)
    const normalizedUpdates = updates.map((update) => ({
      ...update,
      url: transformWebSourceUrl(update.url),
    }));

    if (normalizedUpdates.length > 29) {
      /**
       * The firebase "in" operator has a limit of 30 values.
       * @see https://firebase.google.com/docs/firestore/query-data/queries#in_not-in_and_array-contains-any
       */
      throw new Error(
        'Maximum number of updates (30) exceeded. Please reduce updates or split into multiple calls.'
      );
    }

    const batch = this.db.batch();
    const now = firestore.Timestamp.now();

    const snapshot = await this.webSourceLinksStatusCollection
      .where('sourceId', '==', sourceId)
      .where(
        'url',
        'in',
        normalizedUpdates.map((u) => u.url)
      )
      .get();

    // Create a map of URL to document for quick lookup
    const urlToDoc = new Map(snapshot.docs.map((doc) => [doc.data().url, doc]));

    // Update each document in the batch
    normalizedUpdates.forEach((update) => {
      const doc = urlToDoc.get(update.url);

      if (doc) {
        batch.update(doc.ref, {
          status: update.status,
          ...(update.error && { error: update.error }),
          ...(update.title && { title: update.title }),
          updatedAt: now,
        });
      }
    });

    await batch.commit();
  }

  public static async updateTextSourceBlockStatus({
    sourceId,
    updates,
  }: {
    sourceId: SourceId;
    updates: Array<{
      blockId: string;
      status: TextSourceBlockStatDTO['status'];
      error?: string;
      title?: string;
    }>;
  }): Promise<void> {
    if (updates.length === 0) {
      return;
    }

    if (updates.length > 29) {
      /**
       * The firebase "in" operator has a limit of 30 values.
       * @see https://firebase.google.com/docs/firestore/query-data/queries#in_not-in_and_array-contains-any
       */
      throw new Error(
        'Maximum number of updates (30) exceeded. Please reduce updates or split into multiple calls.'
      );
    }

    const batch = this.db.batch();
    const now = firestore.Timestamp.now();

    const snapshot = await this.textSourceBlocksStatusCollection
      .where('sourceId', '==', sourceId)
      .where(
        'blockId',
        'in',
        updates.map((u) => u.blockId)
      )
      .get();

    const blockIdToDoc = new Map(snapshot.docs.map((doc) => [doc.data().blockId, doc]));

    updates.forEach((update) => {
      const doc = blockIdToDoc.get(update.blockId);

      if (doc) {
        batch.update(doc.ref, {
          status: update.status,
          ...(update.error && { error: update.error }),
          ...(update.title && { title: update.title }),
          updatedAt: now,
        });
      }
    });

    await batch.commit();
  }

  public static async getWebSourceLinksStatus(sourceId: SourceId): Promise<WebSourceLinkStat[]> {
    const snapshot = await this.webSourceLinksStatusCollection
      .where('sourceId', '==', sourceId)
      .get();

    return snapshot.docs.map((doc) =>
      this.mapWebSourceLinkStatDTO(doc.data() as WebSourceLinkStatDTO)
    );
  }

  public static async getTextSourceBlocksStatus(
    sourceId: SourceId
  ): Promise<TextSourceBlockStat[]> {
    const snapshot = await this.textSourceBlocksStatusCollection
      .where('sourceId', '==', sourceId)
      .get();

    return snapshot.docs.map((doc) =>
      this.mapTextSourceBlockStatDTO(doc.data() as TextSourceBlockStatDTO)
    );
  }

  public static async getSourceDocuments(sourceId: SourceId, limit?: number) {
    let query = this.sourceDocumentsCollection
      .where('sourceId', '==', sourceId)
      .orderBy('updatedAt', 'desc');

    if (limit) {
      query = query.limit(limit);
    }

    const snapshot = await query.get();

    if (snapshot.empty) {
      return {
        type: 'empty',
      } as const;
    }

    const data = snapshot.docs.map((doc) => {
      const docData = doc.data() as SourceDocumentDTO;

      return {
        ...docData,
        createdAt: docData.createdAt.toMillis(),
        updatedAt: docData.updatedAt.toMillis(),
      };
    });

    return {
      data,
      type: 'success',
    } as const;
  }

  public static async initializeWebSourceLinksStatusTracking({
    sourceId,
    projectId,
    workspaceId,
    urls,
  }: {
    sourceId: SourceId;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    urls: string[];
  }): Promise<void> {
    if (urls.length > 499) {
      throw new Error(
        'Maximum number of links (500) exceeded. Please reduce links or split into multiple sources.'
      );
    }

    const batch = this.db.batch();
    const now = firestore.Timestamp.now();

    // Normalize URLs to ensure consistency (remove trailing slashes)
    const normalizedUrls = urls.map((url) => transformWebSourceUrl(url));

    normalizedUrls.forEach((url) => {
      const docRef = this.webSourceLinksStatusCollection.doc();

      const dto: WebSourceLinkStatDTO = {
        url,
        id: docRef.id,
        sourceId,
        projectId,
        workspaceId,
        createdAt: now,
        updatedAt: now,
        status: 'extracting',
      };

      batch.set(docRef, dto);
    });

    await batch.commit();
  }

  public static async initializeTextSourceBlocksStatusTracking({
    sourceId,
    projectId,
    workspaceId,
    blocks,
  }: {
    sourceId: SourceId;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    blocks: string[];
  }): Promise<void> {
    if (blocks.length > 499) {
      throw new Error(
        'Maximum number of blocks (500) exceeded. Please reduce blocks or split into multiple sources.'
      );
    }

    const batch = this.db.batch();
    const now = firestore.Timestamp.now();

    blocks.forEach((blockId) => {
      const docRef = this.textSourceBlocksStatusCollection.doc();

      const dto: TextSourceBlockStatDTO = {
        id: docRef.id,
        blockId,
        sourceId,
        projectId,
        workspaceId,
        createdAt: now,
        updatedAt: now,
        status: 'formatting',
      };

      batch.set(docRef, dto);
    });

    await batch.commit();
  }

  private static async invalidateSourceCache(sourceId: SourceId): Promise<void> {
    await redis.del(redisKeys.source.byId(sourceId));
  }

  private static async invalidateProjectSourcesCache(
    projectId: ProjectId,
    type: SourceType
  ): Promise<void> {
    const baseKey = redisKeys.source.byProjectId(projectId, type);

    /**
     * Total number of keys deleted.
     * Deletes the main cache and all status-specific caches.
     */
    const deletedCount = await deleteKeysByPattern(redis, `${baseKey}*`);

    log.info('Invalidated project sources cache', {
      type,
      projectId,
      pattern: `${baseKey}*`,
      deletedKeysCount: deletedCount,
    });
  }

  public static mapWebSourceLinkStatDTO(dto: WebSourceLinkStatDTO): WebSourceLinkStat {
    return {
      ...dto,
      createdAt: dto.createdAt.toMillis(),
      updatedAt: dto.updatedAt.toMillis(),
    };
  }

  public static mapTextSourceBlockStatDTO(dto: TextSourceBlockStatDTO): TextSourceBlockStat {
    return {
      ...dto,
      createdAt: dto.createdAt.toMillis(),
      updatedAt: dto.updatedAt.toMillis(),
    };
  }

  public static mapSourceDocumentDTO(dto: SourceDocumentDTO): SourceDocument {
    return {
      ...dto,
      createdAt: dto.createdAt.toMillis(),
      updatedAt: dto.updatedAt.toMillis(),
    };
  }
}
