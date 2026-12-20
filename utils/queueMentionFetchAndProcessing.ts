import pAll from 'p-all';
import { Client } from '@upstash/workflow';
import { getAppUrl } from '@app/constants/app';
import { isFeatureEnabled } from '@app/utils/features';
import { getMentionPlatformFeature } from '@app/constants/features';
import { ProjectService } from '@app/domains/Project/Project.service';
import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { platforms } from '@app/domains/Mention/Mention.constants/platforms';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceUsageService } from '@app/domains/Workspace/Workspace.service/WorkspaceUsageService';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';

// Initialize Upstash Workflow client
const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

// Set the API endpoint based on environment
const API_ENDPOINT = getAppUrl();

type Params =
  | {
      keywordIds: KeywordId[];
      projectId: ProjectId;
      workspaceId: WorkspaceId;
    }
  | {
      workspaceId: WorkspaceId;
      onlyTriggerNoAgentsAtWork: true;
    }
  | {
      workspaceId: WorkspaceId;
      keywordId: KeywordId;
      platform: MentionPlatform;
    }
  | {
      workspaceId: WorkspaceId;
      keywordId: KeywordId;
    }
  | {
      workspaceId: WorkspaceId;
      newlyEnabledPlatforms: MentionPlatform[];
    }
  | {
      workspaceId: WorkspaceId;
      creditTopUp: true;
    };

type WorkspaceUsage = { unavailablePlatforms: Array<{ id: string }> };

type TaskPayload = {
  type: 'fetch_and_process_keyword_mentions';
  keywordId: KeywordId;
  platform: MentionPlatform;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};

/**
 * Get the tasks to be added to the queue
 * @param keywordIds - The keyword ids
 * @param availablePlatforms - The available platforms
 * @returns The tasks
 */
const getTasks = (
  params: {
    keywordIds: KeywordId[];
    projectIds: ProjectId[];
    workspaceId: WorkspaceId;
  },
  availablePlatforms: MentionPlatform[]
): TaskPayload[] => {
  if (params.keywordIds.length === 0) {
    return [];
  }

  return params.projectIds.flatMap((projectId) =>
    params.keywordIds.flatMap((keywordId) =>
      availablePlatforms.map((platform) => ({
        type: 'fetch_and_process_keyword_mentions' as const,
        keywordId,
        platform,
        projectId,
        workspaceId: params.workspaceId,
      }))
    )
  );
};

/**
 * Get the platforms that are available for the user
 * @param workspaceUsage - The workspace usage object
 * @returns The available platforms
 */
const getAvailablePlatforms = (
  workspaceUsage: WorkspaceUsage,
  disabledPlatforms: MentionPlatform[]
): MentionPlatform[] => {
  const allPlatforms = platforms.map((platform) => platform.type);

  const mentionOnlyPlatforms = allPlatforms.filter(
    (platform) => platform !== 'tiktok' && platform !== 'instagram'
  );

  // Filter out unavailable, disabled and not-configured platforms for the user
  return mentionOnlyPlatforms.filter((platform) => {
    const isUnavailable = workspaceUsage.unavailablePlatforms.some(
      (unavailablePlatform) => unavailablePlatform.id === platform
    );
    const isDisabled = disabledPlatforms.includes(platform as MentionPlatform);
    const platformFeature = getMentionPlatformFeature(platform);
    const isNotConfigured = platformFeature !== null && !isFeatureEnabled(platformFeature);

    return !isUnavailable && !isDisabled && !isNotConfigured;
  });
};

export const queueMentionFetchAndProcessing = async (params: Params) => {
  try {
    const [workspaceUsage, workspace] = await Promise.all([
      WorkspaceUsageService.getUsage(params.workspaceId),
      WorkspaceService.getWorkspaceById(params.workspaceId),
    ]);

    if (!workspaceUsage) throw new Error('Workspace usage not found');
    if (!workspace) throw new Error('Workspace not found');

    const availablePlatforms = getAvailablePlatforms(
      workspaceUsage as WorkspaceUsage,
      (workspace.disabledPlatforms || []) as MentionPlatform[]
    );

    /**
     * Newly enabled platforms: trigger workflows for all workspace keywords
     * using `subsequent_keyword_task` to avoid refetching the full 30-day
     * window. Each keyword uses its own projectId for correct association.
     */
    if ('newlyEnabledPlatforms' in params) {
      const keywords = await KeywordService.getWorkspaceKeywords(params.workspaceId);

      if (keywords.length === 0) {
        console.log('No keywords found for workspace, skipping platform-enable trigger', {
          workspaceId: params.workspaceId,
        });
        return { type: 'success', tasksQueued: 0 } as const;
      }

      const platformsToTrigger = params.newlyEnabledPlatforms.filter((p) =>
        availablePlatforms.includes(p)
      );

      if (platformsToTrigger.length === 0) {
        console.log('No newly enabled platforms are available on this plan', {
          workspaceId: params.workspaceId,
          requested: params.newlyEnabledPlatforms,
        });
        return { type: 'success', tasksQueued: 0 } as const;
      }

      const tasks = keywords.flatMap((keyword) =>
        platformsToTrigger.map((platform) => ({
          type: 'subsequent_keyword_task' as const,
          keywordId: keyword.id,
          platform,
          projectId: keyword.projectId,
          workspaceId: params.workspaceId,
        }))
      );

      const workflowTriggers = tasks.map(
        (task) => () =>
          upstashWorkflowClient.trigger({
            url: `${API_ENDPOINT}/api/app-workflows/process-mentions`,
            body: task,
            retries: 3,
          })
      );

      await pAll(workflowTriggers, { concurrency: 6 });

      console.log(
        `Queued ${
          tasks.length
        } workflow tasks for newly enabled platforms [${platformsToTrigger.join(
          ', '
        )}] in workspace: ${params.workspaceId}`
      );

      return { type: 'success', tasksQueued: tasks.length } as const;
    }

    /**
     * Credit top-up: retrigger workflows only for keywords whose last run
     * was limited by insufficient credits. Uses `subsequent_keyword_task`
     * so we don't re-fetch the full 30-day window.
     */
    if ('creditTopUp' in params) {
      const creditLimitedKeywords = await KeywordService.getCreditLimitedKeywords(
        params.workspaceId
      );

      if (creditLimitedKeywords.length === 0) {
        console.log('No credit-limited keywords found after top-up, skipping', {
          workspaceId: params.workspaceId,
        });
        return { type: 'success', tasksQueued: 0 } as const;
      }

      const tasks = creditLimitedKeywords.flatMap((keyword) => {
        const limitedPlatforms = Object.entries(keyword.creditLimitedPlatforms || {})
          .filter(([, limited]) => limited)
          .map(([platform]) => platform as MentionPlatform)
          .filter((p) => availablePlatforms.includes(p));

        return limitedPlatforms.map((platform) => ({
          type: 'subsequent_keyword_task' as const,
          keywordId: keyword.id,
          platform,
          projectId: keyword.projectId,
          workspaceId: params.workspaceId,
          skipScheduling: true,
        }));
      });

      const workflowTriggers = tasks.map(
        (task) => () =>
          upstashWorkflowClient.trigger({
            url: `${API_ENDPOINT}/api/app-workflows/process-mentions`,
            body: task,
            retries: 3,
          })
      );

      await pAll(workflowTriggers, { concurrency: 6 });

      console.log(
        `Queued ${tasks.length} workflow tasks for ${creditLimitedKeywords.length} credit-limited keywords after top-up in workspace: ${params.workspaceId}`
      );

      return { type: 'success', tasksQueued: tasks.length } as const;
    }

    let keywordIds: KeywordId[];
    let projectIds: ProjectId[];
    let platformFilter: MentionPlatform[] | undefined;

    if ('onlyTriggerNoAgentsAtWork' in params) {
      const [projectKeywords, workspaceProjects] = await Promise.all([
        KeywordService.getWorkspaceKeywords(params.workspaceId),
        ProjectService.getProjectsByWorkspaceId(params.workspaceId),
      ]);

      keywordIds = projectKeywords
        .filter((keyword) => !keyword.agentsAtWork)
        .map((keyword) => keyword.id);

      projectIds = workspaceProjects.map((project) => project.id);
    } else if ('keywordId' in params && 'platform' in params) {
      // Handle specific keyword and platform
      keywordIds = [params.keywordId];

      // Get the project for this keyword to ensure proper project association
      const keywordResult = await KeywordService.getKeyword(params.keywordId);
      if (keywordResult.type !== 'success') throw new Error('Keyword not found');
      const keyword = keywordResult.data;

      projectIds = [keyword.projectId];
      platformFilter = [params.platform];
    } else if ('keywordId' in params) {
      // Handle specific keyword with all available platforms
      keywordIds = [params.keywordId];

      // Get the project for this keyword to ensure proper project association
      const keywordResult = await KeywordService.getKeyword(params.keywordId);
      if (keywordResult.type !== 'success') throw new Error('Keyword not found');
      const keyword = keywordResult.data;

      projectIds = [keyword.projectId];
    } else {
      keywordIds = params.keywordIds;
      projectIds = [params.projectId];
    }

    const tasks = getTasks(
      { keywordIds, projectIds, workspaceId: params.workspaceId },
      platformFilter || availablePlatforms
    );

    // Trigger Upstash workflows
    const workflowTriggers = tasks.map(
      (task) => () =>
        upstashWorkflowClient.trigger({
          url: `${API_ENDPOINT}/api/app-workflows/process-mentions`,
          body: task,
          retries: 3,
        })
    );

    await pAll(workflowTriggers, { concurrency: 6 });

    console.log(`Queued ${tasks.length} workflow tasks for workspaceId: ${params.workspaceId}`);

    return { type: 'success', tasksQueued: tasks.length } as const;
  } catch (error) {
    // TODO: "DLQ" for re-processing
    console.error('CRITICAL ERROR: could not queue mention fetch and processing');
    console.error(error);

    return { type: 'error', tasksQueued: 0 } as const;
  }
};
