import { UserId } from '@app/domains/User/User.types/UserId';
import { Source } from '@app/domains/Sources/Sources.types/Source';
import { checkResourceAccess } from '@app/utils/checkResourceAccess';
import { SourcesService } from '@app/domains/Sources/Sources.service';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';

type CheckSourceAccessParams = {
  userId: UserId;
  /** The source ID from the route or query */
  sourceId: string | string[] | undefined;
  projectId?: string;
  workspaceId?: string;
};

type CheckSourceAccessResult =
  | { type: 'success'; source: Source }
  | { type: 'not_found' }
  | { type: 'forbidden' };

/**
 * Loads the source and checks the signed-in user can access its project.
 * A missing or malformed ID counts as not found.
 */
export const checkSourceAccess = async ({
  userId,
  sourceId,
  projectId,
  workspaceId,
}: CheckSourceAccessParams): Promise<CheckSourceAccessResult> => {
  if (!sourceId || typeof sourceId !== 'string') {
    return { type: 'not_found' };
  }

  const result = await SourcesService.getSourceById(sourceId as SourceId);

  if (result.type === 'source_not_found') {
    return { type: 'not_found' };
  }

  const access = await checkResourceAccess({
    userId,
    projectId,
    workspaceId,
    resource: result.data,
  });

  if (access.type !== 'success') {
    return access;
  }

  return { type: 'success', source: result.data };
};
