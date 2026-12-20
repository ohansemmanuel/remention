import { WORKSPACE_LIMITS } from '@app/constants/limits';

import { getNumberEnv } from '../getNumberEnv';
import { formatLimit, formatUsage } from '../formatLimit';
import { SELF_HOSTED_LIMIT_ENV_VARS, getSelfHostedWorkspaceLimits } from '../selfHostedLimits';

const clearLimitEnv = () => {
  Object.values(SELF_HOSTED_LIMIT_ENV_VARS).forEach((key) => {
    delete process.env[key];
  });
};

describe('getSelfHostedWorkspaceLimits', () => {
  afterEach(clearLimitEnv);

  it('defaults to the paid "max" tier', () => {
    const { max } = WORKSPACE_LIMITS.PAID_TIER;

    expect(getSelfHostedWorkspaceLimits()).toEqual({
      maxWorkspaces: max.maxWorkspaces,
      maxProjects: 6,
      maxKeywords: 20,
      maxDefaultWorkspaceUsers: max.maxDefaultWorkspaceUsers,
      maxAutomationsPerProject: 10,
      unavailablePlatforms: [],
    });
  });

  it('reads each limit from its env var', () => {
    process.env.SELF_HOSTED_MAX_WORKSPACES = '3';
    process.env.SELF_HOSTED_MAX_PROJECTS = '12';
    process.env.SELF_HOSTED_MAX_KEYWORDS_PER_PROJECT = '50';
    process.env.SELF_HOSTED_MAX_WORKSPACE_MEMBERS = '25';
    process.env.SELF_HOSTED_MAX_AUTOMATIONS = '4';

    expect(getSelfHostedWorkspaceLimits()).toMatchObject({
      maxWorkspaces: 3,
      maxProjects: 12,
      maxKeywords: 50,
      maxDefaultWorkspaceUsers: 25,
      maxAutomationsPerProject: 4,
    });
  });

  it('ignores invalid values instead of removing the limit', () => {
    process.env.SELF_HOSTED_MAX_PROJECTS = 'lots';
    process.env.SELF_HOSTED_MAX_KEYWORDS_PER_PROJECT = '0';
    process.env.SELF_HOSTED_MAX_AUTOMATIONS = '2.5';

    expect(getSelfHostedWorkspaceLimits()).toMatchObject({
      maxProjects: 6,
      maxKeywords: 20,
      maxAutomationsPerProject: 10,
    });
  });
});

describe('getNumberEnv', () => {
  afterEach(() => {
    delete process.env.TEST_NUMBER_ENV;
  });

  it('accepts fractions and custom minimums when asked', () => {
    process.env.TEST_NUMBER_ENV = '0.5';
    expect(getNumberEnv('TEST_NUMBER_ENV', 2)).toBe(2);
    expect(getNumberEnv('TEST_NUMBER_ENV', 2, { allowFraction: true, min: 0 })).toBe(0.5);

    process.env.TEST_NUMBER_ENV = '0';
    expect(getNumberEnv('TEST_NUMBER_ENV', 2, { min: 0 })).toBe(0);
  });
});

describe('formatLimit', () => {
  it('shows real numbers, and "Unlimited" only for plans without a limit', () => {
    expect(formatLimit(20)).toBe('20');
    expect(formatLimit(Infinity)).toBe('Unlimited');
    expect(formatLimit(null)).toBe('Unlimited');
    expect(formatUsage(3, 20)).toBe('3 / 20');
  });
});
