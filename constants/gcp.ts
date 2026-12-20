import { validateEnv } from '@app/utils/validateEnv';
import { isFeatureEnabled } from '@app/utils/features';

export type GCPConfig = {
  projectId: string;
  projectNumber: string;
  serviceAccountEmail: string;
  serviceAccountAudience: string;
  workloadIdentityPoolId: string;
  workloadIdentityPoolProviderId: string;
};

/**
 * Google Cloud settings for Cloud Tasks (authenticated with Vercel OIDC).
 * Null when the optional `cloudTasks` feature is not configured.
 */
export const getGCPConfig = (): GCPConfig | null => {
  if (!isFeatureEnabled('cloudTasks')) {
    return null;
  }

  return {
    projectId: validateEnv('GCP_PROJECT_ID'),
    projectNumber: validateEnv('GCP_PROJECT_NUMBER'),
    serviceAccountEmail: validateEnv('GCP_SERVICE_ACCOUNT_EMAIL'),
    serviceAccountAudience: validateEnv('GCP_SERVICE_ACCOUNT_AUDIENCE'),
    workloadIdentityPoolId: validateEnv('GCP_WORKLOAD_IDENTITY_POOL_ID'),
    workloadIdentityPoolProviderId: validateEnv('GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID'),
  };
};
