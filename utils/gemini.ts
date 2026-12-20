import { createGoogleGenerativeAI } from '@ai-sdk/google';

/**
 * The Gemini API key (core). `GEMINI_API_KEY` is the canonical name.
 * `GOOGLE_GENERATIVE_AI_API_KEY` (the Vercel AI SDK default) is accepted as an
 * alias, so either one configures every Gemini call.
 */
export const getGeminiApiKey = () =>
  process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;

/**
 * Vercel AI SDK Gemini provider. Use instead of `google` from `@ai-sdk/google`,
 * which only reads GOOGLE_GENERATIVE_AI_API_KEY. To pick a model, use
 * `getModel` from `@app/utils/ai/models` rather than a model id.
 */
export const google = createGoogleGenerativeAI({ apiKey: getGeminiApiKey() });
