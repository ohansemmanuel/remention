import { serveMany } from '@upstash/workflow/nextjs';

import { JobName } from '@app/workflows/jobs/types';
import { createWorkflowApiHandler } from '@app/utils/createWorkflowApiHandler';
import { sendRedditCommentJob } from '@app/workflows/jobs/sendRedditCommentJob';
import { automationPreviewImageJob } from '@app/workflows/jobs/automationPreviewImageJob';
import {
  deleteSourceDataJob,
  deleteWebsiteSourceLinksJob,
} from '@app/workflows/jobs/sourceCleanupJobs';

export const maxDuration = 300;

/**
 * Background jobs, started with `enqueueJob` (`utils/enqueueJob.ts`) and delivered by QStash.
 * The workflow SDK verifies each request's QStash signature, and `createWorkflowApiHandler`
 * refuses requests outside development when the signing keys are not set.
 */
const jobs: Record<JobName, Parameters<typeof serveMany>[0][string]> = {
  'send-reddit-comment': sendRedditCommentJob,
  'delete-source-data': deleteSourceDataJob,
  'delete-website-source-links': deleteWebsiteSourceLinksJob,
  'automation-preview-image': automationPreviewImageJob,
};

const { POST: upstashPostHandler } = serveMany(jobs);

export default createWorkflowApiHandler(upstashPostHandler);
