import { google } from '@app/utils/gemini';

/**
 * Every AI call picks a model by role rather than by model id, so the models
 * can be swapped in one place. Each role can be overridden with an env var.
 *
 * - fast: lightweight checks (RAG guardrails, query rewriting) and the "min" tier
 * - balanced: chats, prompt refinement and the "medium" tier
 * - pro: the "max" tier
 * - default: everything else (replies, tones, onboarding, sources)
 * - rating: mention relevance rating, the highest-volume call. Falls back to
 *   the `default` role (and its env var) when AI_MODEL_RATING is unset.
 */
type ModelRoleConfig = {
  envVar: string;
  defaultModelId: string;
  /**
   * Use this role's model when the env var is unset
   */
  fallbackRole?: 'fast' | 'balanced' | 'pro' | 'default';
};

const MODEL_ROLES = {
  fast: { envVar: 'AI_MODEL_FAST', defaultModelId: 'gemini-2.5-flash-lite' },
  balanced: { envVar: 'AI_MODEL_BALANCED', defaultModelId: 'gemini-2.5-flash' },
  pro: { envVar: 'AI_MODEL_PRO', defaultModelId: 'gemini-2.5-pro' },
  default: { envVar: 'AI_MODEL_DEFAULT', defaultModelId: 'gemini-3.5-flash' },
  rating: {
    envVar: 'AI_MODEL_RATING',
    defaultModelId: 'gemini-3.5-flash',
    fallbackRole: 'default',
  },
} satisfies Record<string, ModelRoleConfig>;

export type ModelRole = keyof typeof MODEL_ROLES;

/**
 * The model tiers users pick from in chats and automations.
 */
export type ModelTier = 'min' | 'medium' | 'max';

const MODEL_TIER_ROLES: Record<ModelTier, ModelRole> = {
  min: 'fast',
  medium: 'balanced',
  max: 'pro',
};

export const getModelId = (role: ModelRole): string => {
  const { envVar, defaultModelId, fallbackRole }: ModelRoleConfig = MODEL_ROLES[role];

  return process.env[envVar] || (fallbackRole ? getModelId(fallbackRole) : defaultModelId);
};

/**
 * The Gemini model (Vercel AI SDK) for a role.
 */
export const getModel = (role: ModelRole) => google(getModelId(role));

/**
 * The Gemini model (Vercel AI SDK) for a user-selected tier.
 */
export const getModelForTier = (tier: ModelTier) => getModel(MODEL_TIER_ROLES[tier]);
