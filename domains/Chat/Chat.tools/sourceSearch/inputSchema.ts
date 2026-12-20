import { z } from 'zod';

export const sourceSearchToolInputSchema = z.object({
  query: z.string().trim().min(1, 'Search query is required').describe('The search query'),
});

export type SourceSearchToolInputType = z.infer<typeof sourceSearchToolInputSchema>;
