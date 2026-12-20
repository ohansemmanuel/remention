import { z } from 'zod';

export const webSearchToolInputSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, 'Search query is required')
    .describe('A clear, specific question that captures exactly what information you want to find'),
});

export type WebSearchToolInputType = z.infer<typeof webSearchToolInputSchema>;
