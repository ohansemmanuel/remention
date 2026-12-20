import { array, boolean, InferType, object, string } from 'yup';

import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';

/**
 * Background jobs served by `pages/api/jobs/[...job].ts` and enqueued with `enqueueJob`.
 * Each key is the last URL segment of the job, e.g. `/api/jobs/send-reddit-comment`.
 */

export const sendRedditCommentJobSchema = object({
  content: string().required('Comment content is required'),
  parentId: string().required('Reddit parent ID is required'),
  platformUserId: string().required('Platform user ID is required'),
  projectId: string<ProjectId>().required('Project ID is required'),
  workspaceId: string<WorkspaceId>().required('Workspace ID is required'),
  testRun: boolean().optional(),
});

export const deleteSourceDataJobSchema = object({
  sourceId: string<SourceId>().required('Source ID is required'),
  workspaceId: string<WorkspaceId>().required('Workspace ID is required'),
});

export const deleteWebsiteSourceLinksJobSchema = object({
  sourceId: string<SourceId>().required('Source ID is required'),
  workspaceId: string<WorkspaceId>().required('Workspace ID is required'),
  urls: array()
    .of(string().required('URL is required'))
    .min(1, 'At least one URL is required')
    .required('URLs are required'),
});

export const automationPreviewImageJobSchema = object({
  action: string()
    .oneOf(['generate', 'delete'] as const)
    .required('Action is required'),
  automationId: string<AutomationId>().required('Automation ID is required'),
  /**
   * Storage key of the image to delete. Only used by the `delete` action.
   */
  imageKey: string().optional(),
});

export type SendRedditCommentJobPayload = InferType<typeof sendRedditCommentJobSchema>;
export type DeleteSourceDataJobPayload = InferType<typeof deleteSourceDataJobSchema>;
export type DeleteWebsiteSourceLinksJobPayload = InferType<
  typeof deleteWebsiteSourceLinksJobSchema
>;
export type AutomationPreviewImageJobPayload = InferType<typeof automationPreviewImageJobSchema>;

export type JobPayloads = {
  'send-reddit-comment': SendRedditCommentJobPayload;
  'delete-source-data': DeleteSourceDataJobPayload;
  'delete-website-source-links': DeleteWebsiteSourceLinksJobPayload;
  'automation-preview-image': AutomationPreviewImageJobPayload;
};

export type JobName = keyof JobPayloads;
