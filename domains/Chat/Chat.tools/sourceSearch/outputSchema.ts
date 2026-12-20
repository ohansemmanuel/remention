import { z } from 'zod';

export const sourceSearchToolOutputSchema = z.union([
  z.object({
    status: z.literal('success'),
    results: z.string(),
    count: z.number(),
  }),
  z.object({
    status: z.enum(['no_results', 'guardrail_blocked', 'error']),
    message: z.string(),
  }),
]);

export type SourceSearchToolOutputType = z.infer<typeof sourceSearchToolOutputSchema>;
