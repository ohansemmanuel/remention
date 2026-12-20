import { z } from 'zod';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

export const xPostExecutionPayloadSchema = z.object({
  content: z.string().min(1), // Ensure content is not empty
  projectId: z.string() as unknown as z.ZodType<ProjectId>,
  workspaceId: z.string() as unknown as z.ZodType<WorkspaceId>,
  replyToTweetId: z.string().min(1),
  platformUserId: z.string().min(1),
  testRun: z.boolean().optional(),
});

export type XPostExecutionPayload = z.infer<typeof xPostExecutionPayloadSchema>;

export type XPostToApiRequest = {
  content: string;
  projectId: string;
  workspaceId: string;
  replyToTweetId: string;
  platformUserId: string;
};

export type XPostToApiResponse = {
  success: boolean;
  tweetId?: string;
  error?: string;
  doNotRetry?: boolean;
  statusCode?: number;
};
