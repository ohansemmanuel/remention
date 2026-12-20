import { parallel } from 'radash';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { runMiddleware } from '@app/utils/runMiddleware';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectService } from '@app/domains/Project/Project.service';
import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { UserActivationService } from '@app/domains/User/User.service/UserActivationService';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { WorkspaceUsageService } from '@app/domains/Workspace/Workspace.service/WorkspaceUsageService';

type LoginTrackingPayload = {
  userId: UserId;
  userEmail?: string;
  userDisplayName?: string;
  userAgent?: string;
};

export const maxDuration = 300;

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Validate the request using basic auth
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user || !user.id) {
      console.error('Unauthorized request to login tracking');

      return res.status(200).json({ error: 'Unauthorized' });
    }

    const payload: LoginTrackingPayload = req.body;

    const { userId, userEmail, userDisplayName, userAgent } = payload;

    if (!userId) {
      console.error('Missing userId in login tracking');

      return res.status(200).json({ error: 'Missing userId' });
    }

    // Users can only record their own logins. 200 so Cloud Tasks doesn't retry.
    if (userId !== user.id) {
      return res.status(200).json({ error: 'Unauthorized' });
    }

    console.log(`Processing login tracking for user: ${userId}`);

    try {
      // Fetch user workspaces and memberships in parallel
      const [userWorkspaces, workspaceMemberships] = await Promise.all([
        WorkspaceService.getUserWorkspaces(userId),
        WorkspaceMemberService.getWorkspaceMemberships(userId),
      ]);

      if (userWorkspaces.length > 0) {
        // Create membership lookup
        const membershipLookup = workspaceMemberships.reduce((acc, membership) => {
          acc[membership.workspaceId] = membership.role;
          return acc;
        }, {} as Record<WorkspaceId, 'admin' | 'member'>);

        // Gather workspace context efficiently in parallel
        const workspaceDataResults = await parallel(2, userWorkspaces, async (workspace) => {
          const [usage, members, projects] = await Promise.all([
            WorkspaceUsageService.getUsage(workspace.id),
            WorkspaceMemberService.getWorkspaceMembers(workspace.id),
            ProjectService.getProjectsByWorkspaceId(workspace.id),
          ]);

          return { workspace, usage, members, projects };
        });

        // Process workspace context and collect all projects for batch processing
        const workspaceContext: Array<{
          id: WorkspaceId;
          name: string;
          slug: string;
          role: 'admin' | 'member';
          subscriptionType: string;
          subscriptionTier?: string;
          totalUsers: number;
          totalProjects: number;
          totalKeywords: number;
          createdAt: string;
        }> = [];
        const allProjects: any[] = [];

        // eslint-disable-next-line no-restricted-syntax -- plain loop over already-fetched results
        for (const { workspace, usage, members, projects } of workspaceDataResults) {
          workspaceContext.push({
            id: workspace.id,
            name: workspace.name,
            slug: workspace.slug,
            totalUsers: members?.length || 0,
            totalProjects: projects?.length || 0,
            totalKeywords: usage?.currentKeywords || 0,
            subscriptionType: workspace.subscription.type,
            role: membershipLookup[workspace.id] || 'member',
            createdAt: new Date(workspace.createdAt).toISOString(),
            subscriptionTier:
              workspace.subscription.type === 'PAID_TIER' ? workspace.subscription.tier : undefined,
          });

          if (projects) {
            allProjects.push(
              ...projects.map((project) => ({ ...project, workspaceId: workspace.id }))
            );
          }
        }

        // Process projects and keywords only if we have projects to avoid unnecessary calls
        let allKeywords: any[] = [];
        let projectContext: any[] = [];

        if (allProjects.length > 0) {
          // Batch process all projects and their keywords in parallel
          const projectKeywordResults = await parallel(5, allProjects, async (project) => {
            const keywords = await KeywordService.getProjectKeywords(project.id);

            return {
              project,
              keywords: keywords.map((keyword) => ({
                value: keyword.value,
                projectId: project.id,
                projectName: project.name,
                workspaceId: project.workspaceId,
              })),
              keywordCount: keywords.length,
            };
          });

          // Extract final data structures
          allKeywords = projectKeywordResults.flatMap((result) => result.keywords);
          projectContext = projectKeywordResults.map((result) => ({
            id: result.project.id,
            name: result.project.name,
            workspaceId: result.project.workspaceId,
            keywordCount: result.keywordCount,
            createdAt: new Date(result.project.createdAt).toISOString(),
          }));
        }

        // Execute final tracking operations in parallel
        await Promise.all([
          sendServerProductAnalytics.trackUserContext({
            userId,
            context: {
              keywords: allKeywords,
              projects: projectContext,
              workspaces: workspaceContext,
              email: userEmail || undefined,
              name: userDisplayName || undefined,
            },
          }),
          UserActivationService.trackLogin(userId, {
            userAgent: userAgent || '',
            loginMethod: 'email_password',
            totalProjects: projectContext.length,
            totalWorkspaces: workspaceContext.length,
          }),
        ]);

        console.log(`Successfully processed login tracking for user: ${userId}`);
      } else {
        // Still try to track activation even if no workspaces
        await UserActivationService.trackLogin(userId, {
          userAgent: userAgent || '',
          loginMethod: 'email_password',
        });

        console.log(`Processed basic login tracking for user: ${userId} (no workspaces)`);
      }

      return res.status(200).json({
        success: true,
        message: 'Login tracking completed successfully',
      });
    } catch (contextError) {
      console.error('Failed to track user context:', contextError);

      // Still try to track activation even if context sync fails
      try {
        await UserActivationService.trackLogin(userId, {
          userAgent: userAgent || '',
          loginMethod: 'email_password',
        });

        return res.status(200).json({
          success: true,
          message: 'Basic login tracking completed (context tracking failed)',
        });
      } catch (activationError) {
        console.error('Failed to track first login activation:', activationError);
        return res.status(500).json({
          error: 'Failed to track login activation',
          details: activationError instanceof Error ? activationError.message : 'Unknown error',
        });
      }
    }
  } catch (error) {
    console.error('Login tracking handler error:', error);
    return res.status(500).json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export default handler;
