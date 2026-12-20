import { Logger } from 'tslog';
import { exa } from '@app/utils/exa';

import { WebSearchToolOutputType } from './outputSchema';

const log = new Logger({ name: 'WebSearchTool' });

type ExecuteParams = {
  mode: 'basic' | 'advanced';
  query: string;
  systemPrompt?: string;
};

export const executeWebSearchTool = async ({
  mode,
  query,
  systemPrompt,
}: ExecuteParams): Promise<WebSearchToolOutputType> => {
  log.debug('Search query:', query);

  try {
    const result = await exa.answer(query, {
      text: false,
      stream: false,
      systemPrompt,
      model: mode === 'basic' ? 'exa' : 'exa-pro',
    });

    log.debug('Web search result', result);

    return {
      answer: typeof result.answer === 'string' ? result.answer : '',
      citations: result.citations.map((citation) => ({
        id: citation.id,
        url: citation.url,
        text: citation.text ?? '',
        title: citation.title ?? '',
      })),
    };
  } catch (error) {
    log.error('Error searching the web');
    console.error(error);

    return {
      answer: '',
      citations: [],
    };
  }
};
