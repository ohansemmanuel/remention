import { KeywordSuggestionError } from '../Project.types/KeywordSuggestionError';

export const getKeywordSuggestionError = (
  keywordsResult: PromiseSettledResult<unknown>,
  aiProviderErrorStatus: number | undefined
): KeywordSuggestionError => {
  if (keywordsResult.status === 'fulfilled') {
    return null;
  }

  return aiProviderErrorStatus ? 'ai_provider_auth' : 'failed';
};
