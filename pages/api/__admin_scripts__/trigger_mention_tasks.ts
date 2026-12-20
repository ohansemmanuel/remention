import { z } from 'zod';
import pAll from 'p-all';
import { Logger } from 'tslog';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { checkBasicAuth } from '@app/utils/checkBasicAuth';
import { UserId } from '@app/domains/User/User.types/UserId';
import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { ProjectService } from '@app/domains/Project/Project.service';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { queueMentionFetchAndProcessing } from '@app/utils/queueMentionFetchAndProcessing';

const log = new Logger({ name: 'admin/trigger_mention_tasks' });

// Validation schema for request body
const bodySchema = z.object({
  userId: z.string().min(1),
  workspaceId: z.string().optional(),
  keywordId: z.string().optional(),
  platform: z
    .enum(['x', 'bsky', 'linkedin', 'facebook', 'instagram', 'tiktok', 'threads'])
    .optional(),
});

const post = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    if (!checkBasicAuth(req)) {
      log.warn('Unauthorized trigger mention tasks request');
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    const validatedBody = bodySchema.parse(req.body);
    const uid = validatedBody.userId as UserId;

    // Get all workspaces for the user
    const userWorkspaces = await WorkspaceService.getUserWorkspaces(uid);

    if (userWorkspaces.length === 0) {
      return res.status(400).json({
        message: 'No eligible workspaces found for background processing',
      });
    }

    // If specific workspaceId provided, filter to just that workspace
    const workspacesToProcess = validatedBody.workspaceId
      ? userWorkspaces.filter((w) => w.id === validatedBody.workspaceId)
      : userWorkspaces;

    if (validatedBody.workspaceId && workspacesToProcess.length === 0) {
      return res.status(400).json({
        message: 'Specified workspace not found or not eligible for background processing',
      });
    }

    // Create array of workspace processing functions
    const workspaceTasks = workspacesToProcess.map((workspace) => async () => {
      // If specific keywordId and platform are provided, handle differently
      if (validatedBody.keywordId && validatedBody.platform) {
        const result = await queueMentionFetchAndProcessing({
          workspaceId: workspace.id,
          keywordId: validatedBody.keywordId as KeywordId,
          platform: validatedBody.platform as MentionPlatform,
        });

        return {
          workspaceId: workspace.id,
          tasksQueued: 'tasksQueued' in result ? result.tasksQueued : 0,
        };
      }

      // If only specific keywordId is provided (without platform)
      if (validatedBody.keywordId) {
        const result = await queueMentionFetchAndProcessing({
          workspaceId: workspace.id,
          keywordId: validatedBody.keywordId as KeywordId,
        });

        return {
          workspaceId: workspace.id,
          tasksQueued: 'tasksQueued' in result ? result.tasksQueued : 0,
        };
      }

      // Original logic for processing all keywords in workspace
      // Get all projects for the workspace
      const projects = await ProjectService.getProjectsByWorkspaceId(workspace.id);

      // Get all keywords for each project
      const projectKeywordPromises = projects.map(async (project) => {
        const keywords = await KeywordService.getProjectKeywords(project.id);
        return {
          projectId: project.id,
          keywordIds: keywords.map((k) => k.id),
        };
      });

      const projectKeywords = await Promise.all(projectKeywordPromises);

      // Queue tasks for each project's keywords
      const queueTasks = projectKeywords.map(({ projectId, keywordIds }) => async () => {
        if (keywordIds.length === 0) return { tasksQueued: 0 };

        return queueMentionFetchAndProcessing({
          workspaceId: workspace.id,
          projectId,
          keywordIds,
        });
      });

      const queueResults = await pAll(queueTasks, { concurrency: 5 });

      const totalTasksQueued = queueResults.reduce(
        (sum, result) => sum + ('tasksQueued' in result ? result.tasksQueued : 0),
        0
      );

      return {
        workspaceId: workspace.id,
        tasksQueued: totalTasksQueued,
      };
    });

    // Process workspaces with controlled concurrency
    const results = await pAll(workspaceTasks, { concurrency: 3 });

    const totalTasksQueued = results.reduce((sum, result) => sum + result.tasksQueued, 0);

    log.info('Successfully queued mention tasks', {
      userId: uid,
      workspacesProcessed: workspacesToProcess.length,
      totalTasksQueued,
    });

    return res.status(200).json({
      message: 'Success',
      results,
      totalTasksQueued,
      workspacesProcessed: workspacesToProcess.length,
    });
  } catch (error) {
    log.error('Error triggering mention tasks:', error);

    return res.status(500).json({
      message: 'Error triggering mention tasks',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  return post(req, res);
}
