import { UserId } from '@app/domains/User/User.types/UserId';
import { Keyword } from '@app/domains/Keyword/Keyword.types/Keyword';
import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

type CheckKeywordAccessResult =
  | { type: 'success'; keyword: Keyword }
  | { type: 'not_found' }
  | { type: 'forbidden' };

/**
 * The user can act on a keyword when they can access the project it belongs to
 */
export const checkKeywordAccess = async ({
  userId,
  keywordId,
}: {
  userId: UserId;
  keywordId: KeywordId;
}): Promise<CheckKeywordAccessResult> => {
  const keywordResult = await KeywordService.getKeyword(keywordId);

  if (keywordResult.type === 'not_found') {
    return keywordResult;
  }

  const keyword = keywordResult.data;

  const projectAccess = await WorkspaceAccessService.checkProjectAccess({
    userId,
    projectId: keyword.projectId,
    workspaceId: keyword.workspaceId,
  });

  if (projectAccess.type !== 'success') {
    return projectAccess;
  }

  return { type: 'success', keyword };
};
