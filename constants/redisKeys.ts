import crypto from 'crypto';
import { UserId } from '@app/domains/User/User.types/UserId';
import { normaliseUniqueURL } from '@app/utils/normaliseUniqueURL';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { HumaniserId } from '@app/domains/Humaniser/Humaniser.types/HumaniserId';
import { CustomToneId } from '@app/domains/CustomTone/CustomTone.types/CustomToneId';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { SupportedDirectPostingSocialIntegration } from '@app/domains/Social/Social.types/SocialProvider';
import { IntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';
import { SourceStatus, SourceType } from '@app/domains/Sources/Sources.types/SourceDTO';
import { WarmupVariant } from '@app/domains/WarmupSchedule/WarmupSchedule.types/WarmupVariant';

export const redisKeys = {
  user: {
    usage: (userId: UserId) => `user:${userId}:usage`,
    workspaces: (userId: UserId) => `user:${userId}:workspaces`,
    workspaceMemberships: (userId: UserId) => `user:${userId}:workspaceMemberships`,
    activation: (userId: UserId) => `user:${userId}:activation`,
    emailPreferences: (userId: UserId) => `user:${userId}:email-preferences`,
  },
  credits: {
    // Workspace credit balance (combined view of workspace balance + billing period usage)
    // billingPeriod format: DD-MM-YYYY (start of billing period)
    balance: (workspaceId: WorkspaceId, billingPeriod: string) =>
      `credit:workspace-balance:${workspaceId}:${billingPeriod}`,
  },
  creditNotifications: {
    // Track when credits exhausted email was last sent (throttle to once per billing period)
    exhaustedEmailLastSent: (workspaceId: WorkspaceId) =>
      `credit:notifications:${workspaceId}:exhausted-email-last-sent`,
  },

  creditAnalytics: {
    // Track when last exhaustion event was fired (for purchase correlation)
    lastExhausted: (workspaceId: WorkspaceId) => `credit:analytics:${workspaceId}:last-exhausted`,
  },

  workspace: {
    byId: (workspaceId: WorkspaceId) => `workspace:${workspaceId}`,
    usage: (workspaceId: WorkspaceId) => `workspace:${workspaceId}:usage`,
    // returns all projects
    allProjects: (workspaceId: WorkspaceId) => `workspace:${workspaceId}:all-projects`,
    keywords: (workspaceId: WorkspaceId) => `workspace:${workspaceId}:keywords`,
    members: (workspaceId: WorkspaceId) => `workspace:${workspaceId}:members`,
    automations: (workspaceId: WorkspaceId) => `workspace:${workspaceId}:automations`,
    memberAccessibleProjects: (workspaceId: WorkspaceId, userId: UserId) =>
      `workspace:${workspaceId}:member:${userId}:accessible-projects`,
    memberProjectAccess: (workspaceId: WorkspaceId, userId: UserId, projectId: ProjectId) =>
      `workspace:${workspaceId}:member:${userId}:project:${projectId}:access`,
  },

  project: {
    bySlug: (slug: string) => `project:${slug}`,
    byId: (projectId: ProjectId) => `project:${projectId}`,
    keywords: (projectId: ProjectId) => `project:${projectId}:keywords`,
    keywordsCount: (projectId: ProjectId) => `project:${projectId}:keywords:count`,
    customTones: (projectId: ProjectId) => `project:${projectId}:custom-tones`,
    automations: (projectId: ProjectId) => `project:${projectId}:automations`,
  },

  keyword: {
    byId: (keywordId: KeywordId) => `keyword:${keywordId}`,
    processingStatus: (keywordId: KeywordId) => `keyword:${keywordId}:processing_status`,
  },

  customTone: {
    byId: (customToneId: CustomToneId) => `custom-tone:${customToneId}`,
  },

  humaniser: {
    byId: (humaniserId: HumaniserId) => `humaniser:${humaniserId}`,
  },

  automation: {
    byId: (automationId: AutomationId) => `automation:${automationId}`,
    runsById: (automationId: AutomationId) => `automation:${automationId}:runs`,
    /**
     * Marks a subreddit post as already handed to this automation's per-post workflow
     */
    seenSubredditPost: (automationId: AutomationId, postUrlHash: string) =>
      `automation:${automationId}:seen-post:${postUrlHash}`,
  },

  exa: {
    mentions: (platform: MentionPlatform, keyword: string) => `exa:mentions:${platform}:${keyword}`,
  },

  tavily: {
    mentions: (platform: MentionPlatform, keyword: string) =>
      `tavily:mentions:${platform}:${keyword}`,
  },

  workflowTempStore: {
    /**
     * Temporary workflow payloads, used when object storage is not configured
     */
    payload: (storageKey: string) => `workflow-temp:${storageKey}`,
  },

  oauth: {
    /**
     * Single-use OAuth `state` for connecting a social account or integration
     */
    state: (nonce: string) => `oauth:state:${nonce}`,
  },

  social: {
    // Per project: the same social account can be connected in several projects
    token: (
      projectId: ProjectId,
      platform: SupportedDirectPostingSocialIntegration,
      platformUserId: string
    ) => `social:token:${projectId}:${platform}:${platformUserId}`,
    xWorkflowLock: (platformUserId: string) => `social:x-workflow-lock:${platformUserId}`,
    projectConnectedProviders: (projectId: ProjectId) => `social:connected-providers:${projectId}`,
    replyWindow: (
      platform: SupportedDirectPostingSocialIntegration,
      platformUserId: string,
      url: string
    ) =>
      `social:reply-window:${platform}:${platformUserId}:${encodeURIComponent(
        normaliseUniqueURL(url)
      )}`,
    lastPostTime: (platform: SupportedDirectPostingSocialIntegration, platformUserId: string) =>
      `social:last-post-time:${platform}:${platformUserId}`,
    automationDailyPostLimit: ({
      platform,
      platformUserId,
      automationId,
    }: {
      platform: SupportedDirectPostingSocialIntegration;
      platformUserId: string;
      automationId: string;
    }) => `social:automation-daily-post-limit:${platform}:${platformUserId}:${automationId}`,
  },

  xService: {
    /**
     * Global access token for the Remention Client
     * This is NOT user specific (and should not be)
     */
    accessToken: () => 'x:access-token',
  },

  workflow: {
    // Per-run node state for automation workflows (mentionTriggerWorkflow). Written with a TTL
    nodeStatus: (workflowId: string, nodeId: string) =>
      `workflow:${workflowId}:node:${nodeId}:status`,
    nodeOutput: (workflowId: string, nodeId: string) =>
      `workflow:${workflowId}:node:${nodeId}:output`,
  },

  automationTriggerMapping: {
    byTriggerId: (triggerId: KeywordId, projectId: ProjectId) =>
      `automation-trigger-mapping:trigger:${triggerId}:project:${projectId}`,
  },

  notificationSettings: {
    byProjectId: (projectId: ProjectId) => `notification-settings:project:${projectId}`,
  },

  integration: {
    // tokens are stored per project (`integration_tokens` docs carry a projectId)
    token: (projectId: ProjectId, platform: IntegrationProvider, platformUserId: string) =>
      `integration:token:${projectId}:${platform}:${platformUserId}`,
    getConnectedIntegrations: (projectId: ProjectId) =>
      `integration:connected-integrations:${projectId}`,
  },

  redditService: {
    accountInfo: (username: string) => `reddit:account-info:${username}`,
    subredditRules: (subreddit: string) => `reddit:subreddit-rules:${subreddit}`,
    getPost: (url: string, topComments: number) => `reddit:post:${url}:${topComments}`,
    getPosts: (urls: string[], topComments: number) => {
      // Create a short hash from the sorted URLs for a unique but short key
      const sortedUrls = urls.sort().join(',');
      const hash = crypto.createHash('sha256').update(sortedUrls).digest('hex').slice(0, 32);

      return `reddit:posts:${hash}:top-comments:${topComments}`;
    },
    latestSubredditPosts: (subreddit: string, limit: number, type?: string, timeFilter?: string) =>
      `reddit:subreddit-posts:${subreddit}:${limit}${type ? `:${type}` : ''}${
        timeFilter ? `:${timeFilter}` : ''
      }`,
    accessToken: () => 'remention-app:reddit:access-token',
  },

  warmupSchedule: {
    getWarmupSchedule: (
      platformUserId: string,
      platform: SupportedDirectPostingSocialIntegration,
      warmupType: WarmupVariant
    ) => `warmup-schedule:${platformUserId}:${platform}:${warmupType}`,
    getWarmupLimitForToday: (
      platformUserId: string,
      platform: SupportedDirectPostingSocialIntegration,
      warmupType: WarmupVariant
    ) => `warmup-limit-for-today:${platformUserId}:${platform}:${warmupType}`,
  },

  source: {
    byId: (sourceId: SourceId) => `source:${sourceId}`,
    byProjectId: (projectId: ProjectId, type: SourceType, status?: SourceStatus) =>
      `project:${projectId}:sources:${type}${status ? `:${status}` : ''}`,
  },

  label: {
    byId: (labelId: string) => `label:${labelId}`,
    byProjectId: (projectId: string) => `project:${projectId}:labels`,
    byWorkspaceId: (workspaceId: WorkspaceId) => `workspace:${workspaceId}:labels`,
  },

  memory: {
    /**
     *
     * @param platformUserId
     * @param platform
     * @param subspace - can be any social sub space like subreddit for Reddit, Channel for discord or list for X/twitter
     * @returns
     */
    posts: ({
      platform,
      subspace,
      platformUserId,
      isTestRun,
    }: {
      platformUserId: string;
      platform: SupportedDirectPostingSocialIntegration;
      isTestRun: boolean;
      subspace?: string;
    }) =>
      `${isTestRun ? 'test_run_' : ''}memory:posts:${platform}:${platformUserId}${
        subspace ? `:${subspace}` : ''
      }`,
    classification: ({
      url,
      isTestRun,
      platformUserId,
    }: {
      url: string;
      isTestRun: boolean;
      platformUserId: string;
    }) =>
      `${isTestRun ? 'test_run_' : ''}memory:classification:${platformUserId}:${encodeURIComponent(
        normaliseUniqueURL(url)
      )}`,
  },

  mentions: {
    byKeywordPlatform: (keywordId: KeywordId, platform: MentionPlatform) =>
      `function:mentions:${keywordId}:${platform}`,
    byKeywordIdOrUrl: (idOrUrl: string, keywordId?: string) =>
      `mention:by-keyword-id-or-url:${keywordId}:${encodeURIComponent(
        normaliseUniqueURL(idOrUrl)
      )}`,
  },

  payment: {
    invoices: (userId: UserId, limit?: number) =>
      `payment:invoices:${userId}${typeof limit === 'number' ? `:${limit}` : ''}`,
  },

  emailDigest: {
    /**
     * Per frequency, so the daily digest doesn't suppress the weekly one.
     * (Older keys without the frequency suffix are no longer read and expire on their own.)
     */
    lastSent: (workspaceId: WorkspaceId, frequency: 'daily' | 'weekly') =>
      `workspace:${workspaceId}:email-digest:last-sent:${frequency}`,
    /**
     * Claimed by the one run allowed to schedule the digest run at `runAtUnix`,
     * so extra triggers don't start duplicate self-rescheduling chains
     */
    scheduledRun: (frequency: 'daily' | 'weekly', runAtUnix: number) =>
      `email-digest:scheduled-run:${frequency}:${runAtUnix}`,
    stats: (workspaceId: WorkspaceId, date: string) =>
      `workspace:${workspaceId}:email-digest:stats:${date}`,
    batchProgress: (batchId: string) => `email-digest:batch:${batchId}:progress`,
    workflowTracking: () => 'email-digest:workflow:tracking',
  },
};
