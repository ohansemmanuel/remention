import { getOptionalNumberEnv } from '../getNumberEnv';

/**
 * Gemini provider options for classification-style calls (mention rating,
 * automation guardrails, source formatting, project suggestions).
 *
 * `AI_CLASSIFICATION_THINKING_BUDGET` sets the thinking budget in tokens
 * (0 turns thinking off on models that allow it). Unset (the default) passes
 * nothing, so each model keeps its own default thinking behaviour.
 */
export const getClassificationProviderOptions = () => {
  const thinkingBudget = getOptionalNumberEnv('AI_CLASSIFICATION_THINKING_BUDGET', { min: 0 });

  if (thinkingBudget === undefined) {
    return undefined;
  }

  return { google: { thinkingConfig: { thinkingBudget } } };
};
