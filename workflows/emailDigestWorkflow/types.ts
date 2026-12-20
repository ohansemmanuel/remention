import { z } from 'zod';

export const emailDigestPayloadSchema = z.object({
  type: z.enum(['scheduled_run', 'manual_trigger']),
  frequency: z.enum(['daily', 'weekly']).optional().default('weekly'),
  workspaceId: z.string().optional(), // For testing specific workspace
  isTestRun: z.boolean().optional().default(false),
  batchSize: z.number().optional().default(50),
});

export type EmailDigestPayload = z.infer<typeof emailDigestPayloadSchema>;

export interface EmailDigestResult {
  totalProcessed: number;
  totalSent: number;
  totalSkipped: number;
  totalFailed: number;
}
