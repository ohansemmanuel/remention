import { BaseToken } from '../Integration.types/BaseToken';

/**
 * True if a (possibly cached) token belongs to the given project and workspace.
 * One social account, Slack team or Discord server can be connected in several
 * projects, each with its own token.
 */
export const isTokenOfProject = (
  token: Pick<BaseToken, 'projectId' | 'workspaceId'>,
  { projectId, workspaceId }: Pick<BaseToken, 'projectId' | 'workspaceId'>
) => token.projectId === projectId && token.workspaceId === workspaceId;
