export const PATH = {} as const;

export const URL_PARAMS = {
  overview: {
    forceOnboarding: 'fo',
    activeWorkspaceSlug: 'aw',
  },
  settings: {
    keywordsUpdated: 'ku',
  },
  signup: {
    inviteCode: 'ivc',
    ltdPartner: 'lp',
  },
  automations: {
    templateAlias: 't',
  },
  mentions: {
    keywordId: 'k',
  },
} as const;

export const ROUTES = {
  home: '/',
  login: '/login',
  signup: '/signup',
  notFound: '/404',
  pricing: '/pricing',
  onboarding: '/onboarding',
  plainOverview: '/overview',
  forgotPassword: '/forgot-password',
  sources: '/:workspace/:project/sources',
  settings: '/:workspace/:project/settings',
  overview: '/:workspace/:project/overview',
  mentions: '/:workspace/:project/mentions',
  projectAccessDenied: '/access-denied/project',
  automations: '/:workspace/:project/automations',
  duplicateAutomation: '/duplicate/:automationId',
  newAutomation: '/:workspace/:project/automations/new',
  editAutomation: '/:workspace/:project/automations/:automationId',
} as const;

/**
 * next-firebase-auth endpoints that set and clear the server session cookie
 */
export const AUTH_API_ROUTES = {
  login: '/api/login',
  logout: '/api/logout',
} as const;
