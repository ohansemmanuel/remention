import { Logger } from 'tslog';

import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';

/**
 * Server-side product analytics hooks.
 *
 * The original provider (June) has shut down and its integration was removed, so every
 * method is a no-op that only logs at debug level. The call sites and payload shapes are
 * kept so a new provider can be plugged in here without touching the callers.
 */
const log = new Logger({ name: 'sendServerProductAnalytics', minLevel: 3 });

type SocialPlatform = 'x' | 'facebook' | 'reddit' | 'bsky';

type WorkspaceGroupData = {
  name: string;
  slug: string;
  subscriptionType: string;
  subscriptionTier?: string;
  totalUsers: number;
  totalProjects: number;
  totalKeywords: number;
  createdAt: string;
};

const skip = (event: string, data?: unknown) => {
  log.debug(`Product analytics disabled, skipping ${event}`, data);
};

export const sendServerProductAnalytics = {
  /**
   * True while no analytics provider is configured. Callers use it to skip
   * building payloads that would be thrown away.
   */
  isDevEnv: () => true,

  async identifyUser(data: {
    userId: UserId;
    traits: {
      email?: string;
      name?: string;
      avatar?: string;
      signupSource?: string;
      subscriptionStatus?: string;
      totalWorkspaces?: number;
      totalProjects?: number;
      totalKeywords?: number;
      currentWorkspaceId?: WorkspaceId;
      currentProjectId?: ProjectId;
      // Array of workspace slugs the user belongs to
      workspaces?: string[];
      // Array of project names the user has access to
      projects?: string[];
      // Array of keywords the user is monitoring
      keywords?: string[];
    };
    timestamp?: string;
  }) {
    skip('identifyUser', data);
  },

  async trackWorkspaceGroup(data: {
    userId: UserId;
    workspaceId: WorkspaceId;
    workspaceData: WorkspaceGroupData;
    userRole: 'admin' | 'member';
  }) {
    skip('trackWorkspaceGroup', data);
  },

  async trackUserContext(data: {
    userId: UserId;
    context: {
      email?: string;
      name?: string;
      workspaces: Array<
        WorkspaceGroupData & {
          id: WorkspaceId;
          role: 'admin' | 'member';
        }
      >;
      projects: Array<{
        id: ProjectId;
        name: string;
        workspaceId: WorkspaceId;
        keywordCount: number;
        createdAt: string;
      }>;
      keywords: Array<{
        value: string;
        projectId: ProjectId;
        projectName: string;
        workspaceId: WorkspaceId;
      }>;
    };
  }) {
    skip('trackUserContext', data);
  },

  async trackPageView(data: {
    userId: UserId;
    name: 'Settings' | 'Mentions' | 'Overview' | 'Sources' | 'Automations' | 'Onboarding';
    properties?: Record<string, string>;
  }) {
    skip('trackPageView', data);
  },

  async trackOneClickPost(data: {
    userId: UserId;
    workspaceId: WorkspaceId;
    projectId: ProjectId;
    properties: {
      platform: SocialPlatform;
      platformUserId: string;
      contentLength: number;
    };
  }) {
    skip('trackOneClickPost', data);
  },

  async trackManualReplyCopy(data: {
    userId: UserId;
    workspaceId: WorkspaceId;
    projectId: ProjectId;
    properties: {
      platform: SocialPlatform;
      platformUserId: string;
      contentLength: number;
    };
  }) {
    skip('trackManualReplyCopy', data);
  },

  async trackMentionChat(data: {
    userId: UserId;
    properties: {
      platform: string;
      latestMsg: string;
      projectId: ProjectId;
    };
  }) {
    skip('trackMentionChat', data);
  },

  async trackSourceChat(data: {
    userId: UserId;
    properties: {
      sourceId: string;
      projectId: ProjectId;
      workspaceId: WorkspaceId;
      latestMsg: string;
    };
  }) {
    skip('trackSourceChat', data);
  },

  async trackSentNotification(data: {
    userId: UserId;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    properties: {
      platform: string;
      platformUserId: string;
    };
  }) {
    skip('trackSentNotification', data);
  },

  async trackSocialAccountConnection(data: {
    userId: UserId;
    workspaceId: WorkspaceId;
    projectId?: ProjectId;
    properties: {
      platform:
        | 'x'
        | 'bsky'
        | 'reddit'
        | 'slack'
        | 'tiktok'
        | 'linkedin'
        | 'youtube'
        | 'discord'
        | 'facebook'
        | 'instagram';
      platformUserId: string;
      platformUsername?: string;
    };
  }) {
    skip('trackSocialAccountConnection', data);
  },

  async trackActivation(data: {
    userId: UserId;
    event: 'Logged In' | 'Project Created' | 'Mention Reply Generated' | 'First Reply Post';
    timestamp: Date;
    properties?: {
      // Login properties
      userAgent?: string;
      loginMethod?: string;
      totalWorkspaces?: number;
      totalProjects?: number;

      // Project Creation properties
      projectName?: string;
      projectUrl?: string;
      workspaceId?: WorkspaceId;
      workspaceName?: string;
      keywordsCount?: number;
      projectDescription?: string;

      // Mention Reply Generation properties
      platform?: string;
      projectId?: ProjectId;
      toneUsed?: string;

      // Reply Post properties
      postPlatform?: string;
      contentLength?: number;
      postMethod?: 'one_click' | 'manual_copy';
      automationUsed?: boolean;
    };
  }) {
    skip('trackActivation', data);
  },

  async flush() {
    // Nothing is queued while no provider is configured.
  },
};
