import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { rateLimit } from '@app/utils/rateLimit';
import { responseTypes } from '@app/constants/server';
import { isFeatureEnabled } from '@app/utils/features';
import { MAX_KEYWORDS_PER_REQUEST } from '@app/constants/limits';
import { assertNever } from '@app/utils/assertNever';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { getUrlFriendlyString } from '@app/utils/getUrlFriendlyString';
import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { ProjectService } from '@app/domains/Project/Project.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { UserActivationService } from '@app/domains/User/User.service/UserActivationService';
import { SourcesService } from '@app/domains/Sources/Sources.service';
import { WorkspaceUsageService } from '@app/domains/Workspace/Workspace.service/WorkspaceUsageService';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

const log = new Logger({ name: 'project-api' });

const createProjectSchema = yup.object({
  name: yup.string().required('Project name is required'),

  slug: yup
    .string()
    .required('Slug is required')
    .transform((value) => getUrlFriendlyString(value)),

  url: yup.string().required('URL is required').url('Please enter a valid URL'),

  title: yup.string().required('Title is required'),

  image: yup.string().nullable().url('Image URL must be valid'),

  description: yup.string().nullable().required('Description is required'),

  workspaceId: yup.string().required('Workspace ID is required'),

  createdBy: yup.string().required('Creator ID is required'),

  keywords: yup
    .array()
    .of(
      yup.object({
        value: yup.string().required('Keyword value is required'),
        query: yup.string().default(''),
        ratingFocus: yup.string().default(''),
      })
    )
    .max(
      MAX_KEYWORDS_PER_REQUEST,
      `A project can have at most ${MAX_KEYWORDS_PER_REQUEST} keywords`
    )
    .required('At least one keyword is required'),

  replyInstruction: yup.string().nullable().optional().default(null),
});

const deleteProjectSchema = yup.object({
  projectId: yup.string().required('Project ID is required'),
});

// Default client communicated deletion rate limit
const projectDeletionRateLimit = rateLimit(1, '72 h');

// Internal deletion spam protection
const internalDeletionSpamProtection = rateLimit(2, '30 d');

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info(`Handling ${req.method} request`, {
    url: req.url,
    body: req.body,
  });

  switch (req.method) {
    case 'POST': {
      try {
        // TODO: use the ID from the user here and remove createdBy from payload
        const user = await runMiddleware<User>(req, res, validateSecretRequest);

        if (!user?.id) {
          return res.status(401).json({
            type: responseTypes.UNAUTHORIZED,
            message: 'Unauthorized',
          });
        }

        const userId = user.id as UserId;

        log.debug('Validating project creation payload', { body: req.body });

        const validatedData = await createProjectSchema.validate(req.body, {
          abortEarly: false,
          stripUnknown: true,
        });

        const workspaceAccess = await WorkspaceAccessService.checkWorkspaceAccess({
          userId,
          workspaceId: validatedData.workspaceId as WorkspaceId,
        });

        if (workspaceAccess.type !== 'success') {
          return sendAccessError(res, workspaceAccess);
        }

        // Per-project keyword limit, checked before the project is created
        const workspaceUsage = await WorkspaceUsageService.getUsage(
          validatedData.workspaceId as WorkspaceId
        );

        if (workspaceUsage && validatedData.keywords.length > workspaceUsage.maxKeywords) {
          return res.status(400).json({
            type: responseTypes.WORKSPACE_KEYWORD_LIMIT_REACHED,
            message: `A project can have up to ${workspaceUsage.maxKeywords} keywords`,
          });
        }

        log.info('Creating new project', {
          name: validatedData.name,
          workspaceId: validatedData.workspaceId,
        });

        const result = await ProjectService.createNewProject({
          url: validatedData.url,
          slug: validatedData.slug,
          name: validatedData.name,
          title: validatedData.title,
          image: validatedData.image ?? null,
          createdBy: userId,
          description: validatedData.description ?? null,
          workspaceId: validatedData.workspaceId as WorkspaceId,
          replyInstruction: validatedData.replyInstruction ?? null,
        });

        switch (result.type) {
          case 'success': {
            log.info('Project created successfully', {
              projectId: result.data.id,
              keywords: validatedData.keywords.length,
            });

            const keywordResult = await KeywordService.createMultipleKeywords(
              validatedData.keywords.map((keyword) => ({
                value: keyword.value,
                query: keyword.query || null,
                projectId: result.data.id,
                createdBy: userId,
                workspaceId: validatedData.workspaceId as WorkspaceId,
                ratingFocus: keyword.ratingFocus || null,
              }))
            );

            switch (keywordResult.type) {
              case 'success':
                try {
                  const workspace = await WorkspaceService.getWorkspaceById(
                    validatedData.workspaceId as WorkspaceId
                  );

                  await UserActivationService.trackProjectCreation(userId, {
                    projectName: validatedData.name,
                    projectUrl: validatedData.url,
                    workspaceName: workspace?.name,
                    keywordsCount: validatedData.keywords.length,
                    workspaceId: validatedData.workspaceId as WorkspaceId,
                    projectDescription: validatedData.description || undefined,
                  });
                } catch (activationError) {
                  // Don't fail project creation if activation tracking fails
                  log.warn('Failed to track first project creation:', activationError);
                }

                // Create first source using web-crawl workflow (fire-and-forget).
                // Only when Website sources (Tavily + Upstash Vector) is configured
                if (isFeatureEnabled('websiteSources')) {
                  SourcesService.createWebsiteSource({
                    links: [{ url: validatedData.url }],
                    title: 'Website',
                    description: `Auto-indexed content from ${validatedData.url}`,
                    projectId: result.data.id,
                    workspaceId: validatedData.workspaceId as WorkspaceId,
                    userId,
                    workflowType: 'crawl',
                  }).catch((sourceError) => {
                    // Log error but don't fail project creation
                    log.error('Failed to create first source for new project:', sourceError);
                  });
                }

                return res.status(201).json({
                  type: responseTypes.SUCCESS,
                  message: 'Project created successfully',
                  id: result.data.id,
                  slug: result.data.slug,
                });

              case 'workspace_keyword_limit_reached':
                // Delete the project since we couldn't create keywords
                await ProjectService.deleteProject(result.data.id, result.data.workspaceId);
                return res.status(400).json({
                  type: responseTypes.WORKSPACE_KEYWORD_LIMIT_REACHED,
                  message: 'Workspace keyword limit reached',
                });

              default:
                return assertNever(keywordResult);
            }
          }

          case 'workspace_project_limit_reached':
            log.warn('Project creation failed - workspace project limit reached', {
              workspaceId: validatedData.workspaceId,
            });

            return res.status(400).json({
              type: responseTypes.WORKSPACE_PROJECT_LIMIT_REACHED,
              message: 'Workspace project limit reached',
            });

          case 'slug_already_exists':
            log.warn('Project creation failed - duplicate slug', {
              slug: validatedData.slug,
              workspaceId: validatedData.workspaceId,
            });

            return res.status(400).json({
              type: responseTypes.SLUG_ALREADY_EXISTS,
              message: 'A project with this slug already exists in the workspace',
            });

          default:
            return assertNever(result);
        }
      } catch (error) {
        if (error instanceof yup.ValidationError) {
          log.warn('Validation failed for project creation', {
            errors: error.errors,
          });
          return res.status(400).json({
            type: responseTypes.BAD_REQUEST,
            details: error.errors,
          });
        }

        log.error('Internal server error', { error });
        return res.status(500).json({
          type: responseTypes.INTERNAL_ERROR,
          message: 'Internal server error',
        });
      }
    }

    case 'GET':
      log.info('GET request not implemented');
      return res.status(200).json({ message: 'OK' });

    case 'PUT':
      log.info('PUT request not implemented');
      return res.status(200).json({ message: 'OK' });

    case 'DELETE':
      try {
        const user = await runMiddleware<User>(req, res, validateSecretRequest);

        if (!user?.id) {
          return res.status(401).json({
            type: responseTypes.UNAUTHORIZED,
            message: 'Unauthorized',
          });
        }

        const userId = user.id as UserId;

        log.debug('Validating project deletion payload', { body: req.body });

        const validatedData = await deleteProjectSchema.validate(req.body, {
          abortEarly: false,
          stripUnknown: true,
        });

        const projectId = validatedData.projectId as ProjectId;

        // Get project to verify it exists, the user can access it, and get workspaceId
        // Only workspace admins can delete projects
        const projectAccess = await WorkspaceAccessService.checkProjectAccess({
          userId,
          projectId,
          requireAdmin: true,
        });

        if (projectAccess.type !== 'success') {
          return sendAccessError(res, projectAccess);
        }

        const { project } = projectAccess;

        // Check rate limit before attempting deletion
        const { success: rateLimitPassed } = await projectDeletionRateLimit.limit(userId);

        if (!rateLimitPassed) {
          log.warn('Project deletion rate limited', { userId, projectId });

          return res.status(429).json({
            type: responseTypes.RATE_LIMITED,
            message:
              'You recently deleted a project. Please wait 72 hours before attempting to delete another project',
          });
        }

        const { success: internalDeletionSpamProtectionPassed } =
          await internalDeletionSpamProtection.limit(userId);

        if (!internalDeletionSpamProtectionPassed) {
          log.warn('Internal deletion spam protection triggered', { userId, projectId });

          return res.status(429).json({
            type: responseTypes.RATE_LIMITED,
            message:
              'You have made too many project deletions this month. Please contact support if you need to delete more projects.',
          });
        }

        log.info('Deleting project', {
          projectId,
          projectName: project.name,
          workspaceId: project.workspaceId,
          userId,
        });

        const deleteResult = await ProjectService.deleteProject(projectId, project.workspaceId);

        switch (deleteResult.type) {
          case 'success':
            log.info('Project deleted successfully', {
              projectId,
              projectName: project.name,
            });

            return res.status(200).json({
              type: responseTypes.SUCCESS,
              message: 'Project deleted successfully',
            });

          case 'error':
            log.error('Failed to delete project', {
              projectId,
              error: deleteResult.message,
            });

            return res.status(500).json({
              type: responseTypes.INTERNAL_ERROR,
              message: deleteResult.message || 'Failed to delete project',
            });

          default:
            return assertNever(deleteResult);
        }
      } catch (error) {
        if (error instanceof yup.ValidationError) {
          log.warn('Validation failed for project deletion', {
            errors: error.errors,
          });

          return res.status(400).json({
            type: responseTypes.BAD_REQUEST,
            details: error.errors,
          });
        }

        log.error('Internal server error during project deletion', { error });
        return res.status(500).json({
          type: responseTypes.INTERNAL_ERROR,
          message: 'Internal server error',
        });
      }

    default:
      log.warn('Method not allowed', { method: req.method });
      return res.status(405).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not allowed',
      });
  }
}
