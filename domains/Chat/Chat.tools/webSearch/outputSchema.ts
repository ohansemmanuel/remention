import { z } from 'zod';

export const webSearchToolOutputSchema = z.object({
  answer: z.string(),
  citations: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      url: z.string(),
      text: z.string().optional(),
    })
  ),
});

export type WebSearchToolOutputType = z.infer<typeof webSearchToolOutputSchema>;
