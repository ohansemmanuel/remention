import { WorkflowContext } from '@upstash/workflow';
import { createWorkflow } from '@upstash/workflow/nextjs';

import { SourceDataCleanupService } from '@app/domains/Sources/Sources.service/SourceDataCleanupService';

import { validateJobPayload } from './validateJobPayload';
import { deleteSourceDataJobSchema, deleteWebsiteSourceLinksJobSchema } from './types';

/**
 * Deletes the documents, status tracking and vectors of a deleted source
 * (`SourcesService.deleteSource`)
 */
export const deleteSourceDataJob = createWorkflow(async (context: WorkflowContext<unknown>) => {
  const payload = await validateJobPayload(
    'delete-source-data',
    deleteSourceDataJobSchema,
    context.requestPayload
  );

  if (!payload) {
    return;
  }

  await context.run('Delete source data', () => SourceDataCleanupService.deleteSourceData(payload));
});

/**
 * Deletes the documents, status tracking and vectors of links removed from a website source
 * (`SourcesService.updateWebsiteSource`)
 */
export const deleteWebsiteSourceLinksJob = createWorkflow(
  async (context: WorkflowContext<unknown>) => {
    const payload = await validateJobPayload(
      'delete-website-source-links',
      deleteWebsiteSourceLinksJobSchema,
      context.requestPayload
    );

    if (!payload) {
      return;
    }

    await context.run('Delete website source links data', () =>
      SourceDataCleanupService.deleteWebsiteSourceLinksData(payload)
    );
  }
);
