import { Index } from '@upstash/vector';

import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { validateEnv } from './validateEnv';
import { FeatureDisabledError, isFeatureEnabled } from './features';

let vectorIndex: Index | null = null;

/**
 * Upstash Vector index for knowledge sources (the optional `knowledgeSources` feature).
 * Created on first use, so importing this file never fails when it is not configured.
 */
const getVectorIndex = () => {
  if (!isFeatureEnabled('knowledgeSources')) {
    throw new FeatureDisabledError('knowledgeSources');
  }

  vectorIndex ??= new Index({
    url: validateEnv('UPSTASH_VECTOR_REST_URL'),
    token: validateEnv('UPSTASH_VECTOR_REST_TOKEN'),
  });

  return vectorIndex;
};

export const getWorkspaceVectorNamespace = (workspaceId: WorkspaceId) =>
  getVectorIndex().namespace(workspaceId);
