import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';

/**
 * Whether a notification setting may point at this keyword: either the
 * special value `'all'`, or a keyword that belongs to the given project.
 */
export async function isProjectKeywordOrAll(keywordId: string, projectId: ProjectId) {
  if (keywordId === 'all') {
    return true;
  }

  const keyword = await KeywordService.getKeyword(keywordId as KeywordId);

  return keyword.type === 'success' && keyword.data.projectId === projectId;
}
