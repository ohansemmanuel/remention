/**
 * @jest-environment node
 */
import { getModel, getModelId, getModelForTier } from '../ai/models';

describe('AI model roles', () => {
  const ENV_VARS = [
    'AI_MODEL_FAST',
    'AI_MODEL_BALANCED',
    'AI_MODEL_PRO',
    'AI_MODEL_DEFAULT',
    'AI_MODEL_RATING',
  ];

  afterEach(() => {
    ENV_VARS.forEach((envVar) => {
      delete process.env[envVar];
    });
  });

  it('uses the default Gemini model for each role', () => {
    expect(getModelId('fast')).toBe('gemini-2.5-flash-lite');
    expect(getModelId('balanced')).toBe('gemini-2.5-flash');
    expect(getModelId('pro')).toBe('gemini-2.5-pro');
    expect(getModelId('default')).toBe('gemini-3.5-flash');
  });

  it('lets an env var override a role', () => {
    process.env.AI_MODEL_PRO = 'gemini-3.5-pro';

    expect(getModelId('pro')).toBe('gemini-3.5-pro');
    expect(getModel('pro').modelId).toBe('gemini-3.5-pro');
  });

  it('ignores an empty override', () => {
    process.env.AI_MODEL_FAST = '';

    expect(getModelId('fast')).toBe('gemini-2.5-flash-lite');
  });

  it('rates mentions with the default model unless AI_MODEL_RATING is set', () => {
    expect(getModelId('rating')).toBe('gemini-3.5-flash');

    process.env.AI_MODEL_DEFAULT = 'gemini-custom';
    expect(getModelId('rating')).toBe('gemini-custom');

    process.env.AI_MODEL_RATING = 'gemini-2.5-flash-lite';
    expect(getModelId('rating')).toBe('gemini-2.5-flash-lite');
  });

  it('maps user tiers to roles', () => {
    expect(getModelForTier('min').modelId).toBe('gemini-2.5-flash-lite');
    expect(getModelForTier('medium').modelId).toBe('gemini-2.5-flash');
    expect(getModelForTier('max').modelId).toBe('gemini-2.5-pro');
  });
});
