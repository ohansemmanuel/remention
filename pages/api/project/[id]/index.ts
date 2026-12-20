import * as yup from 'yup';
import { Logger } from 'tslog';
import { parallel } from 'radash';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { assertNever } from '@app/utils/assertNever';
import { runMiddleware } from '@app/utils/runMiddleware';
import { responseTypes } from '@app/constants/server';
import { MAX_KEYWORDS_PER_REQUEST } from '@app/constants/limits';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { ProjectService } from '@app/domains/Project/Project.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceUsageService } from '@app/domains/Workspace/Workspace.service/WorkspaceUsageService';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';
import { replaceAndReprocessKeyword } from '@app/domains/Keyword/Keyword.service/replaceAndReprocessKeyword';

const log = new Logger({ name: 'project-update-api' });

const normalizeKeywordValue = (value: string) => value.trim().toLowerCase();

const toNullableTrimmedString = (value: string | null | undefined) => {
  const trimmedValue = value?.trim();
  return trimmedValue || null;
};

const hasUniqueKeywordValues = (keywords: Array<{ value?: string | null }> | undefined) => {
  if (!keywords) {
    return true;
  }

  const normalizedValues = keywords.map((keyword) => normalizeKeywordValue(keyword.value || ''));
  return new Set(normalizedValues).size === normalizedValues.length;
};

const keywordSchema = yup.object({
  value: yup.string().trim().required('Keyword value is required'),
  query: yup.string().nullable().default(null),
  ratingFocus: yup.string().nullable().default(null),
});

const updateProjectSchema = yup.object({
  description: yup.string().required('Description is required'),
  keywords: yup
    .array()
    .of(keywordSchema)
    .test('unique-keyword-values', 'Keywords must be unique', hasUniqueKeywordValues)
    .max(
      MAX_KEYWORDS_PER_REQUEST,
      `A project can have at most ${MAX_KEYWORDS_PER_REQUEST} keywords`
    )
    .required('At least one keyword is required'),
  replyInstruction: yup.string().transform((value) => value ?? ''),
});

type NormalizedKeywordInput = {
  value: string;
  query: string | null;
  ratingFocus: string | null;
};

type KeywordReplacement = {
  id: KeywordId;
  value: string;
  query: string | null;
  ratingFocus: string | null;
};

// TODO: updates in batched writes to avoid weird errors

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') {
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    const projectId = req.query.id as ProjectId;
    if (!projectId) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Project ID is required',
      });
    }

    const validatedData = await updateProjectSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    // Get current project to verify it exists, the user can access it, and get workspaceId
    const projectAccess = await WorkspaceAccessService.checkProjectAccess({
      userId: user.id as UserId,
      projectId,
    });

    if (projectAccess.type !== 'success') {
      return sendAccessError(res, projectAccess);
    }

    const { project } = projectAccess;

    // Get current keywords to calculate difference
    const currentKeywords = await KeywordService.getProjectKeywords(projectId);

    const normalizedKeywords: NormalizedKeywordInput[] = validatedData.keywords.map((keyword) => ({
      value: normalizeKeywordValue(keyword.value),
      query: toNullableTrimmedString(keyword.query),
      ratingFocus: toNullableTrimmedString(keyword.ratingFocus),
    }));

    const currentKeywordsByValue = new Map(
      currentKeywords.map((keyword) => [normalizeKeywordValue(keyword.value), keyword])
    );

    const newKeywordsByValue = new Map(
      normalizedKeywords.map((keyword) => [keyword.value, keyword])
    );

    // Calculate keywords to add and remove
    const keywordsToAdd = normalizedKeywords.filter(
      (keyword) => !currentKeywordsByValue.has(keyword.value)
    );
    const keywordsToRemove = currentKeywords.filter(
      (keyword) => !newKeywordsByValue.has(normalizeKeywordValue(keyword.value))
    );

    // Find existing keywords that need query or ratingFocus updates and reprocess them
    const keywordsToReplace: KeywordReplacement[] = normalizedKeywords.flatMap((keyword) => {
      const existingKeyword = currentKeywordsByValue.get(keyword.value);
      if (!existingKeyword) {
        return [];
      }

      const queryChanged = (existingKeyword.query ?? null) !== keyword.query;
      const ratingFocusChanged = (existingKeyword.ratingFocus ?? null) !== keyword.ratingFocus;

      if (!queryChanged && !ratingFocusChanged) {
        return [];
      }

      return [
        {
          value: keyword.value,
          query: keyword.query,
          ratingFocus: keyword.ratingFocus,
          id: existingKeyword.id,
        },
      ];
    });

    /**
     * Per-project keyword limit. Only checked when keywords are added, so a project
     * already above a lowered limit can still be edited or trimmed. Checked before
     * any change so the update isn't applied halfway.
     */
    if (keywordsToAdd.length > 0) {
      const workspaceUsage = await WorkspaceUsageService.getUsage(project.workspaceId);

      if (workspaceUsage && normalizedKeywords.length > workspaceUsage.maxKeywords) {
        return res.status(400).json({
          type: responseTypes.WORKSPACE_KEYWORD_LIMIT_REACHED,
          message: `A project can have up to ${workspaceUsage.maxKeywords} keywords`,
        });
      }
    }

    log.info({
      keywordsToAdd: keywordsToAdd.map((k) => k.value),
      keywordsToReplace: keywordsToReplace.map((k) => k.value),
      newKeywordValues: normalizedKeywords.map((k) => k.value),
      currentKeywordValues: currentKeywords.map((k) => normalizeKeywordValue(k.value)),
      keywordsToRemove: keywordsToRemove.map((k) => k.value),
    });

    // Update project description
    if (project.description !== validatedData.description) {
      await ProjectService.updateDescription(projectId, validatedData.description);
    }

    // Update project reply instruction
    if (project.replyInstruction !== validatedData.replyInstruction) {
      await ProjectService.updateReplyInstruction(projectId, validatedData.replyInstruction ?? '');
    }

    // Remove stale keywords
    await Promise.all(keywordsToRemove.map((keyword) => KeywordService.deleteKeyword(keyword.id)));

    // Replace and reprocess existing keywords when query/ratingFocus changed
    const keywordReplacementResults = await parallel(
      3,
      keywordsToReplace,
      async (keywordToReplace) => ({
        keywordId: keywordToReplace.id,
        result: await replaceAndReprocessKeyword({
          keywordId: keywordToReplace.id,
          query: keywordToReplace.query,
          ratingFocus: keywordToReplace.ratingFocus,
        }),
      })
    );

    const workspaceLimitReachedDuringReplace = keywordReplacementResults.find(
      ({ result }) => result.type === 'workspace_keyword_limit_reached'
    );

    if (workspaceLimitReachedDuringReplace) {
      log.error('Workspace keyword limit reached while replacing existing keyword', {
        keywordId: workspaceLimitReachedDuringReplace.keywordId,
        projectId,
      });
      return res.status(500).json({
        type: responseTypes.INTERNAL_ERROR,
        message: 'Critical error occured while updating your keyword. Please recreate the keyword.',
      });
    }

    keywordReplacementResults
      .filter(({ result }) => result.type === 'keyword_not_found')
      .forEach(({ keywordId }) => {
        log.warn('Keyword not found during replace/reprocess in project update', {
          keywordId,
          projectId,
        });
      });

    // Add new keywords
    if (keywordsToAdd.length > 0) {
      const keywordResult = await KeywordService.createMultipleKeywords(
        keywordsToAdd.map((keyword) => ({
          value: keyword.value,
          query: keyword.query,
          ratingFocus: keyword.ratingFocus,
          projectId: project.id,
          createdBy: project.createdBy,
          workspaceId: project.workspaceId,
        }))
      );

      switch (keywordResult.type) {
        case 'workspace_keyword_limit_reached': {
          log.info('Workspace keyword limit reached');
          return res.status(400).json({
            type: responseTypes.WORKSPACE_KEYWORD_LIMIT_REACHED,
            message: 'Workspace keyword limit reached',
          });
        }

        case 'success':
          return res.status(200).json({
            type: responseTypes.SUCCESS,
            message: 'Project updated successfully',
          });

        default:
          return assertNever(keywordResult);
      }
    }

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      message: 'Project updated successfully',
    });
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        details: error.errors,
      });
    }

    log.error('Error updating project:', error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
