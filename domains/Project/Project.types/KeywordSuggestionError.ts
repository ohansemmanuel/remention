/**
 * Why onboarding has no suggested keywords:
 * - ai_provider_auth: the AI provider rejected the API key (401 or 403)
 * - failed: any other error
 */
export type KeywordSuggestionError = 'ai_provider_auth' | 'failed' | null;
