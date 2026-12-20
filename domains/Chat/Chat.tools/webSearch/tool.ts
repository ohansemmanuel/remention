import { tool } from 'ai';

import { executeWebSearchTool } from './execute';
import { webSearchToolDescription } from './description';
import { webSearchToolInputSchema } from './inputSchema';
import { webSearchToolOutputSchema } from './outputSchema';

type Params = {
  mode: 'basic' | 'advanced';
  systemPrompt?: string;
};

/**
 * AI SDK tool that searches the web (Exa answer) and returns an answer with citations.
 */
export const getWebSearchTool = ({ mode, systemPrompt }: Params) =>
  tool({
    description: webSearchToolDescription,
    inputSchema: webSearchToolInputSchema,
    outputSchema: webSearchToolOutputSchema,
    execute: async (input) => executeWebSearchTool({ mode, systemPrompt, query: input.query }),
  });
