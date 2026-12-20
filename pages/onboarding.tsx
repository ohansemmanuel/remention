import { Logger } from 'tslog';
import { AuthAction, withUser, withUserTokenSSR } from 'next-firebase-auth';

import { assertNever } from '@app/utils/assertNever';
import { ROUTES } from '@app/constants/routes';
import { UserId } from '@app/domains/User/User.types/UserId';
import { Onboarding } from 'features/Onboarding';
import { ProjectService } from '@app/domains/Project/Project.service';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { WorkspaceUsage } from '@app/domains/Workspace/Workspace.types/WorkspaceUsage';
import { WorkspaceSubscriptionTier } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { WorkspaceUsageService } from '@app/domains/Workspace/Workspace.service/WorkspaceUsageService';
import { filterProjectsByUserAccess } from '@app/utils/filterProjectsByUserAccess';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';

const log = new Logger({ name: 'onboarding' });

type PageProps = {
  workspace: Workspace;
  workspaceUsage: WorkspaceUsage;
  subscriptionTier?: WorkspaceSubscriptionTier;
};

export const getServerSideProps = withUserTokenSSR({
  whenUnauthed: AuthAction.REDIRECT_TO_LOGIN,
})(async ({ user }) => {
  if (!user?.id) {
    throw new Error('User not found');
  }

  const uid = user.id as UserId;

  try {
    sendServerProductAnalytics.trackPageView({
      userId: uid,
      name: 'Onboarding',
    });

    const workspaces = await WorkspaceService.getUserWorkspaces(uid);

    await sendServerProductAnalytics.flush();

    if (workspaces.length === 0) {
      log.info('No workspaces found, redirecting to login');
      return { redirect: { destination: ROUTES.home, permanent: false } };
    }

    const selectedWorkspace = workspaces[0];

    const workspaceProjectsResult = await ProjectService.getProjectsByWorkspaceSlug(
      selectedWorkspace.slug
    );

    switch (workspaceProjectsResult.type) {
      case 'workspace_not_found':
        return { redirect: { destination: ROUTES.notFound, permanent: false } };

      case 'success': {
        if (workspaceProjectsResult.data.projects.length > 0) {
          const workspaceMembers = await WorkspaceMemberService.getWorkspaceMembers(
            selectedWorkspace.id
          );

          const accessibleProjects = await filterProjectsByUserAccess({
            userId: uid,
            workspaceMembers,
            workspaceId: selectedWorkspace.id,
            projects: workspaceProjectsResult.data.projects,
          });

          const targetProject =
            accessibleProjects.length > 0
              ? accessibleProjects[0]
              : workspaceProjectsResult.data.projects[0];

          const workspacePath = ROUTES.overview
            .replace(':workspace', selectedWorkspace.slug)
            .replace(':project', targetProject.slug);

          return { redirect: { destination: workspacePath, permanent: false } };
        }

        const workspaceUsage = await WorkspaceUsageService.getUsage(selectedWorkspace.id);

        const subscriptionTier =
          selectedWorkspace.subscription.type === 'PAID_TIER'
            ? selectedWorkspace.subscription.tier
            : undefined;

        return {
          props: {
            workspace: selectedWorkspace,
            workspaceUsage,
            subscriptionTier: subscriptionTier || null,
          },
        };
      }

      default:
        return assertNever(workspaceProjectsResult);
    }
  } catch (error) {
    log.error('Failed in onboarding:', error);
    throw new Error('Failed to load onboarding');
  }
});

const Page = ({ workspace, workspaceUsage, subscriptionTier }: PageProps) => (
  <Onboarding
    workspace={workspace}
    workspaceUsage={workspaceUsage}
    subscriptionTier={subscriptionTier}
  />
);

export default withUser<PageProps>({
  whenAuthed: AuthAction.RENDER,
  whenUnauthedAfterInit: AuthAction.REDIRECT_TO_LOGIN,
})(Page);
