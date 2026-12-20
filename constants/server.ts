export const responseTypes = {
  INTERNAL_ERROR: 'internal_error',
  BAD_REQUEST: 'bad_request',
  SUCCESS: 'success',
  NOT_FOUND: 'resource_not_found',
  UNAUTHORIZED: 'unauthorized',
  NO_AUTH: 'no_auth', // No auth headers passed
  UNSUPPORTED_METHOD: 'unsupported_method', // HTTP method is not supported
  ACTION_PREVIOUSLY_APPLIED: 'action_previously_applied', // e.g., tagging a user who's already tagged
  RATE_LIMITED: 'too_many_requests',
  SLUG_ALREADY_EXISTS: 'slug_already_exists',
  FORBIDDEN: 'forbidden',
  NO_KEYWORDS: 'no_keywords',
  SUBSCRIPTION_EXPIRED: 'subscription_expired',
  NO_ACTIVE_KEYWORDS: 'no_active_keywords',
  PLATFORM_UNAVAILABLE: 'platform_unavailable',
  PLATFORM_DISABLED: 'platform_disabled',
  INVALID_AUTOMATION_WORKFLOW: 'invalid_automation_workflow',
  WORKSPACE_AUTOMATION_LIMIT_REACHED: 'workspace_automation_limit_reached', // When a workspace has reached its limit for automations (e.g., per project)
  WORKSPACE_KEYWORD_LIMIT_REACHED: 'workspace_keyword_limit_reached', // When a workspace has reached its limit for keywords
  WORKSPACE_PROJECT_LIMIT_REACHED: 'workspace_project_limit_reached', // When a workspace has reached its limit for projects
  USER_WORKSPACE_LIMIT_REACHED: 'user_workspace_limit_reached', // When a user has reached their maximum number of workspaces
  SIGNUP_NOT_ALLOWED: 'signup_not_allowed', // Sign-up is closed, or ALLOWED_SIGNUP_EMAILS is set and the email isn't on it
  WORKSPACE_MEMBER_LIMIT_REACHED: 'workspace_member_limit_reached', // When a workspace has reached its limit for members
  PLAN_UNAUTHORIZED: 'plan_unauthorized', // When a user's plan doesn't support a feature/template
  BILLING_DISABLED: 'billing_disabled', // Purchase/checkout attempted while BILLING_ENABLED is not "true"
  FEATURE_DISABLED: 'feature_disabled', // When an optional feature's env vars are not set on this server
} as const;
