import { Logger } from 'tslog';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { queueMentionFetchAndProcessing } from '@app/utils/queueMentionFetchAndProcessing';
import { WorkflowManagementService } from '@app/domains/Automations/Automation.service/WorkflowManagementService';

import { KeywordService } from '.';

const log = new Logger({ name: 'replace-and-reprocess-keyword-service' });

type Params = {
  keywordId: KeywordId;
  query?: string | null;
  ratingFocus?: string | null;
};

type Result =
  | { type: 'keyword_not_found' }
  | { type: 'workspace_keyword_limit_reached' }
  | {
      type: 'success';
      data: {
        projectId: ProjectId;
        workspaceId: WorkspaceId;
        oldKeywordId: KeywordId;
        newKeywordId: KeywordId;
        tasksQueued: number;
      };
    };

export const replaceAndReprocessKeyword = async (params: Params): Promise<Result> => {
  const existingKeywordResult = await KeywordService.getKeyword(params.keywordId);

  if (existingKeywordResult.type === 'not_found') {
    return { type: 'keyword_not_found' };
  }

  const existingKeyword = existingKeywordResult.data;

  const nextQuery = params.query === undefined ? existingKeyword.query ?? null : params.query;
  const nextRatingFocus =
    params.ratingFocus === undefined ? existingKeyword.ratingFocus ?? null : params.ratingFocus;

  await WorkflowManagementService.cancelWorkflowsByKeyword(params.keywordId);

  const deleteResult = await KeywordService.deleteKeyword(params.keywordId);
  if (deleteResult.type === 'not_found') {
    return { type: 'keyword_not_found' };
  }

  const createResult = await KeywordService.createKeyword(
    {
      value: existingKeyword.value,
      projectId: existingKeyword.projectId,
      createdBy: existingKeyword.createdBy,
      workspaceId: existingKeyword.workspaceId,
      query: nextQuery,
      ratingFocus: nextRatingFocus,
    },
    { isReplacement: true }
  );

  if (createResult.type === 'workspace_keyword_limit_reached') {
    return { type: 'workspace_keyword_limit_reached' };
  }

  const queueResult = await queueMentionFetchAndProcessing({
    workspaceId: createResult.data.workspaceId,
    keywordId: createResult.data.id,
  });

  const tasksQueued = queueResult.type === 'success' ? queueResult.tasksQueued : 0;

  if (queueResult.type === 'error') {
    log.warn('Keyword replaced but mention queueing failed', {
      newKeywordId: createResult.data.id,
      oldKeywordId: params.keywordId,
      workspaceId: createResult.data.workspaceId,
    });
  }

  return {
    type: 'success',
    data: {
      tasksQueued,
      oldKeywordId: params.keywordId,
      newKeywordId: createResult.data.id,
      projectId: createResult.data.projectId,
      workspaceId: createResult.data.workspaceId,
    },
  };
};
