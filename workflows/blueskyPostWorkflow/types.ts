import { z } from 'zod';

export const blueskyPostWorkflowPayloadSchema = z.object({
  replyToPostUri: z.string().min(1),
  content: z.string().min(1),
  projectId: z.string().min(1),
  workspaceId: z.string().min(1),
  platformUserId: z.string().min(1),
});

export type BlueskyPostWorkflowPayload = z.infer<typeof blueskyPostWorkflowPayloadSchema>;
