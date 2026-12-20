import { getVercelOidcToken } from '@vercel/functions/oidc';
import { ExternalAccountClient } from 'google-auth-library';

import { GCPConfig } from '@app/constants/gcp';

/**
 * Get the GCP auth client for the Vercel OIDC token
 * Note that this only has access to Cloud tasks and Pub/Sub
 * (as configured in the workload identity pool)
 * Only works on Vercel
 * @returns The GCP auth client
 */
export const getGCPAuthClient = (config: GCPConfig) => {
  const JSONClient = ExternalAccountClient.fromJSON({
    type: 'external_account',
    audience: `//iam.googleapis.com/projects/${config.projectNumber}/locations/global/workloadIdentityPools/${config.workloadIdentityPoolId}/providers/${config.workloadIdentityPoolProviderId}`,
    subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
    token_url: 'https://sts.googleapis.com/v1/token',
    service_account_impersonation_url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${config.serviceAccountEmail}:generateAccessToken`,
    subject_token_supplier: {
      // Use the Vercel OIDC token as the subject token
      getSubjectToken: getVercelOidcToken,
    },
  });

  return JSONClient ?? undefined;
};
