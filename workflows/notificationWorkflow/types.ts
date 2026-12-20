import { z } from 'zod';

export const notificationPayloadSchema = z.object({
  platform: z.enum(['slack', 'discord']),
  automationId: z.string().min(1),
  data: z.object({
    message: z.string().min(1),
    postUrl: z.string().url(),
    author: z.string().min(1),
    title: z.string().min(1),
    projectId: z.string().min(1),
    workspaceId: z.string().min(1),
    platformUserId: z.string().min(1),
    sourcePlatform: z.string().min(1),
    timestamp: z.number().optional(),
    rating: z.string().optional(),
    keyword: z.string().optional(),
  }),
});

export type SendNotificationWorkflowPayload = z.infer<typeof notificationPayloadSchema>;
