import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { assertNever } from '@app/utils/assertNever';
import { NextApiRequest, NextApiResponse } from 'next';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { MentionService } from '@app/domains/Mention/Mention.service';
import { ProjectService } from '@app/domains/Project/Project.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { WorkspaceMemberProjectAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberProjectAccessService';
import {
  MentionCursor,
  MentionPlatform,
  MentionRelevance,
} from '@app/domains/Mention/Mention.types/Mention';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { isSubscriptionExpired } from '@app/domains/Workspace/Workspace.utils/isSubscriptionExpired';
import { WorkspaceUsageService } from '@app/domains/Workspace/Workspace.service/WorkspaceUsageService';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';

const log = new Logger({ name: 'project-api' });

const querySchema = yup.object({
  platform: yup
    .string()
    .oneOf([
      'x',
      'linkedin',
      'reddit',
      'threads',
      'bsky',
      'facebook',
      'youtube',
    ] as MentionPlatform[])
    .required(),
  projectId: yup.string().required(),
  keywordIds: yup.array(yup.string()).optional(),
  relevance: yup.string().oneOf(['latest', 'most relevant']).optional().default('latest'),
  ratings: yup
    .array(yup.string().oneOf(['high', 'medium', 'low']))
    .optional()
    .default(['high', 'medium']),
  limit: yup.number().integer().min(1).max(100).optional().default(50),
  cursor: yup
    .object({
      timestamp: yup.number().nullable(),
      ratingScore: yup.number().nullable(),
      id: yup.string(),
    })
    .optional(),
  readStatus: yup.string().oneOf(['all', 'read', 'unread']).optional().default('all'),
  labelIds: yup.array(yup.string()).optional(),
  startDate: yup.string().optional(),
  endDate: yup.string().optional(),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info('Mentions API request received', {
    method: req.method,
    body: req.body,
    url: req.url,
  });

  if (req.method !== 'POST') {
    log.warn('Method not allowed', {
      method: req.method,
    });
    return res.status(405).json({ error: 'Method not implemented' });
  }

  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        msg: 'Unauthorized',
      });
    }

    const validatedQuery = await querySchema.validate(req.body);

    log.info('Fetching mentions', {
      projectId: validatedQuery.projectId,
      platform: validatedQuery.platform,
    });

    const projectResult = await ProjectService.getProjectById(
      validatedQuery.projectId as ProjectId
    );

    switch (projectResult.type) {
      case 'project_not_found':
        return res.status(404).json({
          type: responseTypes.NOT_FOUND,
          msg: 'Project not found',
        });

      case 'success': {
        const project = projectResult.data;

        // Check if user has access to this project
        const members = await WorkspaceMemberService.getWorkspaceMembers(project.workspaceId);
        const userMember = members.find((m) => m.userId === user.id);

        if (!userMember) {
          return res.status(403).json({
            type: responseTypes.FORBIDDEN,
            msg: 'User is not a member of this workspace',
          });
        }

        // Check project access
        const hasAccess = await WorkspaceMemberProjectAccessService.hasUserProjectAccess(
          user.id as UserId,
          project.id,
          project.workspaceId
        );

        if (!hasAccess) {
          return res.status(403).json({
            type: responseTypes.FORBIDDEN,
            msg: 'You do not have access to this project',
          });
        }

        // Get workspace & workspace usage to check platform availability
        const [workspaceUsage, workspace] = await Promise.all([
          WorkspaceUsageService.getUsage(project.workspaceId),
          WorkspaceService.getWorkspaceById(project.workspaceId),
        ]);

        if (!workspaceUsage) {
          return res.status(404).json({
            type: responseTypes.NOT_FOUND,
            msg: 'Workspace usage not found',
          });
        }

        if (!workspace) {
          return res.status(404).json({
            type: responseTypes.NOT_FOUND,
            msg: 'Workspace not found',
          });
        }

        const subscriptionExpiryStatus = isSubscriptionExpired(workspace.subscription, 'strict');

        if (subscriptionExpiryStatus.result) {
          return res.status(403).json({
            type: responseTypes.SUBSCRIPTION_EXPIRED,
            reason: subscriptionExpiryStatus.reason,
            msg: 'Your subscription is no longer active',
          });
        }

        // Check if platform is unavailable by plan
        const isUnavailable = workspaceUsage.unavailablePlatforms.some(
          (platform) => platform.id === validatedQuery.platform
        );

        if (isUnavailable) {
          log.warn('Platform not available for workspace tier', {
            platform: validatedQuery.platform,
            workspaceId: project.workspaceId,
          });

          return res.status(403).json({
            type: responseTypes.PLATFORM_UNAVAILABLE,
            msg: 'This platform is not available in your current workspace tier',
          });
        }

        // Check if platform is disabled by user settings
        const isDisabledByWorkspace = (workspace.disabledPlatforms || []).includes(
          validatedQuery.platform as MentionPlatform
        );

        if (isDisabledByWorkspace) {
          log.warn('Platform disabled by workspace settings', {
            platform: validatedQuery.platform,
            workspaceId: project.workspaceId,
          });

          return res.status(403).json({
            type: responseTypes.PLATFORM_DISABLED,
            msg: 'This platform has been disabled for this workspace',
          });
        }

        const result = await MentionService.getMentions({
          projectId: validatedQuery.projectId as ProjectId,
          platform: validatedQuery.platform as MentionPlatform,
          keywordIds: validatedQuery.keywordIds as KeywordId[],
          relevance: validatedQuery.relevance as 'latest' | 'most relevant',
          limit: validatedQuery.limit,
          cursor: validatedQuery.cursor as MentionCursor | undefined,
          ratings: validatedQuery.ratings as MentionRelevance['rating'][],
          readStatus: (validatedQuery.readStatus as 'all' | 'read' | 'unread') ?? 'all',
          labelIds: validatedQuery.labelIds as string[],
          startDate: validatedQuery.startDate,
          endDate: validatedQuery.endDate,
        });

        switch (result.type) {
          case 'success':
            log.info('Mentions fetched successfully', {
              totalMentions: result.data.length,
            });
            return res.status(200).json({
              type: responseTypes.SUCCESS,
              data: result.data,
              hasNextPage: result.hasNextPage,
              cursor: result.cursor,
            });

          case 'no_keywords':
            log.warn('No keywords found', {
              projectId: validatedQuery.projectId,
            });
            return res
              .status(404)
              .json({ msg: 'No keywords found for project', type: responseTypes.NO_KEYWORDS });

          case 'no_active_keywords':
            log.warn('No active keywords found', {
              projectId: validatedQuery.projectId,
            });
            return res.status(404).json({
              msg: 'No active keywords found for project',
              type: responseTypes.NO_ACTIVE_KEYWORDS,
            });

          case 'error':
            log.error('Error fetching mentions', {
              error: result.error,
            });
            return res.status(500).json({ msg: result.error, type: responseTypes.INTERNAL_ERROR });

          default:
            log.error('Unknown error type');
            return res
              .status(500)
              .json({ msg: 'Unknown error', type: responseTypes.INTERNAL_ERROR });
        }
      }

      default:
        return assertNever(projectResult);
    }
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      log.warn('Validation error', {
        error: error.message,
        invalidFields: error.errors,
      });
      return res.status(400).json({ msg: error.message, type: responseTypes.BAD_REQUEST });
    }

    log.error('Internal server error', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });

    return res
      .status(500)
      .json({ msg: 'Internal server error', type: responseTypes.INTERNAL_ERROR });
  }
}
