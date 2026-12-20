import { LTD_PARTNERS } from './ltdPartners';

/**
 * TODO: In the future, we'll need to make this dynamic e.g., for users who have customer support use cases where a limit is silly.
 * Or for automations like user DM -> do something where there shouldn't be a limit (or we charge for said limits)
 */
export const MAX_DAILY_AUTOMATION_POST_LIMIT = 30;

/**
 * Upper bound on the keywords one API request may send for a project, whatever
 * the plan. A sanity cap on payload size; the real per-project limit
 * (`maxKeywords`) is checked against the workspace's usage.
 */
export const MAX_KEYWORDS_PER_REQUEST = 1000;

export const LOCAL_WORKSPACE_LIMITS = {
  maxWorkspaces: 1,
  maxProjects: 6, // per workspace
  maxKeywords: 20, // per project
  maxDefaultWorkspaceUsers: 10,
  maxAutomationsPerProject: 10, // per project
  unavailablePlatforms: [],
};

export const WORKSPACE_LIMITS = {
  PAID_TIER: {
    starter: {
      maxWorkspaces: 1,
      maxProjects: 1,
      maxKeywords: 5,
      maxDefaultWorkspaceUsers: 1,
      maxAutomationsPerProject: 2,
      unavailablePlatforms: [],
    },
    pro: {
      maxWorkspaces: 1,
      maxProjects: 3, // per workspace
      maxKeywords: 10, // per project
      maxDefaultWorkspaceUsers: 3,
      maxAutomationsPerProject: 5,
      unavailablePlatforms: [],
    },
    max: {
      maxWorkspaces: 1,
      maxProjects: 6, // per workspace
      maxKeywords: 20, // per project
      maxDefaultWorkspaceUsers: 10,
      maxAutomationsPerProject: 10,
      unavailablePlatforms: [],
    },
    business: {
      maxWorkspaces: Infinity,
      maxProjects: Infinity,
      maxKeywords: Infinity,
      maxDefaultWorkspaceUsers: Infinity,
      maxAutomationsPerProject: Infinity,
      unavailablePlatforms: [],
    },
  },
  NO_CC_TRIAL: {
    maxProjects: 1,
    maxKeywords: 2,
    maxWorkspaces: 1,
    maxDefaultWorkspaceUsers: 1,
    maxAutomationsPerProject: 1,
    unavailablePlatforms: [
      { label: 'LinkedIn', id: 'linkedin' },
      { label: 'Threads', id: 'threads' },
      { label: 'X', id: 'x' },
      { label: 'Facebook', id: 'facebook' },
    ],
  },
};

const DEFAULT_LTD_TIER_LIMITS = {
  /**
   * Internally, maps to the 'starter' tier
   */
  'tier-1': {
    maxWorkspaces: 1,
    maxProjects: 1,
    maxKeywords: 5,
    maxDefaultWorkspaceUsers: 1,
    maxAutomationsPerProject: 2,
    unavailablePlatforms: [],
    monthlyAICredits: 5000,
  },
  /**
   * Internally, maps to the 'starter' tier
   */
  'tier-2': {
    maxWorkspaces: 1,
    maxProjects: 2, // per workspace
    maxKeywords: 7, // per project
    maxDefaultWorkspaceUsers: 2,
    maxAutomationsPerProject: 3,
    unavailablePlatforms: [],
    monthlyAICredits: 10000,
  },
  /**
   * Internally, maps to the 'pro' tier
   */
  'tier-3': {
    maxWorkspaces: 1,
    maxProjects: 3, // per workspace
    maxKeywords: 10, // per project
    maxDefaultWorkspaceUsers: 3,
    maxAutomationsPerProject: 5,
    unavailablePlatforms: [],
    monthlyAICredits: 20000,
  },
  /**
   * Internally, maps to the 'pro' tier
   */
  'tier-4': {
    maxWorkspaces: 1,
    maxProjects: 4, // per workspace
    maxKeywords: 15, // per project
    maxDefaultWorkspaceUsers: 5,
    maxAutomationsPerProject: 10,
    unavailablePlatforms: [],
    monthlyAICredits: 30000,
  },
  /**
   * Internally, maps to the 'max' tier
   */
  'tier-5': {
    maxWorkspaces: 1,
    maxProjects: 6, // per workspace
    maxKeywords: 20, // per project
    maxDefaultWorkspaceUsers: 10,
    maxAutomationsPerProject: 10,
    unavailablePlatforms: [],
    monthlyAICredits: 50000,
  },
  business: WORKSPACE_LIMITS.PAID_TIER.business,
} as const;

const ROCKETHUB_LTD_TIER_LIMITS = {
  /**
   * Internally, maps to the 'starter' tier
   */
  'tier-1': {
    maxWorkspaces: 1,
    maxProjects: 1,
    maxKeywords: 5,
    maxDefaultWorkspaceUsers: 1,
    maxAutomationsPerProject: 2,
    unavailablePlatforms: [],
    monthlyAICredits: 5000,
  },
  /**
   * Internally, maps to the 'starter' tier
   */
  'tier-2': {
    maxWorkspaces: 1,
    maxProjects: 3, // per workspace
    maxKeywords: 10, // per project
    maxDefaultWorkspaceUsers: 3,
    maxAutomationsPerProject: 2,
    unavailablePlatforms: [],
    monthlyAICredits: 10000,
  },
  /**
   * Internally, maps to the 'pro' tier
   */
  'tier-3': {
    maxWorkspaces: 1,
    maxProjects: 5, // per workspace
    maxKeywords: 15, // per project
    maxDefaultWorkspaceUsers: 5,
    maxAutomationsPerProject: 5,
    unavailablePlatforms: [],
    monthlyAICredits: 20000,
  },
  /**
   * Internally, maps to the 'max' tier
   */
  'tier-4': {
    maxWorkspaces: 1,
    maxProjects: 10, // per workspace
    maxKeywords: 20, // per project
    maxDefaultWorkspaceUsers: 10,
    maxAutomationsPerProject: 10,
    unavailablePlatforms: [],
    monthlyAICredits: 30000,
  },
  /**
   * NB: No tier-5 for Rockethub
   * Internally, maps to the 'max' tier
   */
  'tier-5': {
    maxWorkspaces: 1,
    maxProjects: 10, // per workspace
    maxKeywords: 20, // per project
    maxDefaultWorkspaceUsers: 10,
    maxAutomationsPerProject: 10,
    unavailablePlatforms: [],
    monthlyAICredits: 30000,
  },
  business: WORKSPACE_LIMITS.PAID_TIER.business,
} as const;

/**
 * Default limits for every workspace/user when billing is disabled (self-hosted
 * mode): the paid "max" tier. Each can be changed with an env var, see
 * `utils/selfHostedLimits.ts`. They bound how much one instance can spend on
 * Exa/Gemini when several people share it.
 */
export const SELF_HOSTED_DEFAULT_LIMITS = {
  maxWorkspaces: WORKSPACE_LIMITS.PAID_TIER.max.maxWorkspaces, // per user
  maxProjects: WORKSPACE_LIMITS.PAID_TIER.max.maxProjects, // per workspace
  maxKeywords: WORKSPACE_LIMITS.PAID_TIER.max.maxKeywords, // per project
  maxDefaultWorkspaceUsers: WORKSPACE_LIMITS.PAID_TIER.max.maxDefaultWorkspaceUsers,
  maxAutomationsPerProject: WORKSPACE_LIMITS.PAID_TIER.max.maxAutomationsPerProject,
} as const;

export const DEFAULT_LTD_WORKSPACE_LIMITS = {
  default: {
    PAID_TIER: DEFAULT_LTD_TIER_LIMITS,
    NO_CC_TRIAL: WORKSPACE_LIMITS.NO_CC_TRIAL,
  },
  [LTD_PARTNERS.ROCKETHUB]: {
    PAID_TIER: ROCKETHUB_LTD_TIER_LIMITS,
    NO_CC_TRIAL: WORKSPACE_LIMITS.NO_CC_TRIAL,
  },
} as const;

export type LTDPartnerLimits = typeof DEFAULT_LTD_WORKSPACE_LIMITS;

export type LTDPartnerKey = keyof LTDPartnerLimits;
