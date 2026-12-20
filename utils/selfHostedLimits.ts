import { SELF_HOSTED_DEFAULT_LIMITS } from '@app/constants/limits';

import { getNumberEnv } from './getNumberEnv';

/**
 * Env vars that override the self-hosted (billing off) limits. Unset or invalid
 * values keep the default (the paid "max" tier, `SELF_HOSTED_DEFAULT_LIMITS`).
 */
export const SELF_HOSTED_LIMIT_ENV_VARS = {
  maxWorkspaces: 'SELF_HOSTED_MAX_WORKSPACES',
  maxProjects: 'SELF_HOSTED_MAX_PROJECTS',
  maxKeywords: 'SELF_HOSTED_MAX_KEYWORDS_PER_PROJECT',
  maxDefaultWorkspaceUsers: 'SELF_HOSTED_MAX_WORKSPACE_MEMBERS',
  maxAutomationsPerProject: 'SELF_HOSTED_MAX_AUTOMATIONS',
} as const;

/**
 * Limits for every workspace/user when billing is disabled (self-hosted mode).
 * Read on every call (server-side), so changing an env var and restarting is
 * enough: stored workspace limits are overridden on read
 * (`resolveWorkspaceUsageLimits`).
 */
export const getSelfHostedWorkspaceLimits = () => ({
  maxWorkspaces: getNumberEnv(
    SELF_HOSTED_LIMIT_ENV_VARS.maxWorkspaces,
    SELF_HOSTED_DEFAULT_LIMITS.maxWorkspaces
  ),
  maxProjects: getNumberEnv(
    SELF_HOSTED_LIMIT_ENV_VARS.maxProjects,
    SELF_HOSTED_DEFAULT_LIMITS.maxProjects
  ),
  maxKeywords: getNumberEnv(
    SELF_HOSTED_LIMIT_ENV_VARS.maxKeywords,
    SELF_HOSTED_DEFAULT_LIMITS.maxKeywords
  ),
  maxDefaultWorkspaceUsers: getNumberEnv(
    SELF_HOSTED_LIMIT_ENV_VARS.maxDefaultWorkspaceUsers,
    SELF_HOSTED_DEFAULT_LIMITS.maxDefaultWorkspaceUsers
  ),
  maxAutomationsPerProject: getNumberEnv(
    SELF_HOSTED_LIMIT_ENV_VARS.maxAutomationsPerProject,
    SELF_HOSTED_DEFAULT_LIMITS.maxAutomationsPerProject
  ),
  unavailablePlatforms: [],
});
