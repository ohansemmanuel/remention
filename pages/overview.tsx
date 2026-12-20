import { Logger } from 'tslog';
import { AuthAction, withUser, withUserTokenSSR } from 'next-firebase-auth';

import { assertNever } from '@app/utils/assertNever';
import { ROUTES, URL_PARAMS } from '@app/constants/routes';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectService } from '@app/domains/Project/Project.service';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { filterProjectsByUserAccess } from '@app/utils/filterProjectsByUserAccess';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';

const log = new Logger({ name: 'overview' });

export const getServerSideProps = withUserTokenSSR({
  whenUnauthed: AuthAction.REDIRECT_TO_LOGIN,
})(async ({ user, query }) => {
  if (!user?.id) {
    throw new Error('User not found');
  }

  const uid = user.id as UserId;
  const activeWorkspaceSlug = query[URL_PARAMS.overview.activeWorkspaceSlug] as string | undefined;

  try {
    sendServerProductAnalytics.trackPageView({
      userId: uid,
      name: 'Overview',
      properties: {
        onboarding: 'true',
      },
    });

    const workspaces = await WorkspaceService.getUserWorkspaces(uid);

    await sendServerProductAnalytics.flush();

    if (workspaces.length === 0) {
      log.info('No workspaces found, redirecting to login');
      return {
        redirect: {
          destination: ROUTES.home,
          permanent: false,
        },
      };
    }

    // Select workspace based on query parameter or default to first workspace
    const selectedWorkspace = activeWorkspaceSlug
      ? workspaces.find((w) => w.slug === activeWorkspaceSlug)
      : workspaces[0];

    if (!selectedWorkspace) {
      return {
        redirect: {
          destination: ROUTES.notFound,
          permanent: false,
        },
      };
    }

    const workspaceProjectsResult = await ProjectService.getProjectsByWorkspaceSlug(
      selectedWorkspace.slug
    );

    switch (workspaceProjectsResult.type) {
      case 'workspace_not_found':
        return {
          redirect: {
            destination: ROUTES.notFound,
            permanent: false,
          },
        };

      case 'success': {
        if (workspaceProjectsResult.data.projects.length > 0) {
          // Get workspace members for access filtering
          const workspaceMembers = await WorkspaceMemberService.getWorkspaceMembers(
            selectedWorkspace.id
          );

          // Filter projects based on user access
          const accessibleProjects = await filterProjectsByUserAccess({
            userId: uid,
            workspaceMembers,
            workspaceId: selectedWorkspace.id,
            projects: workspaceProjectsResult.data.projects,
          });

          /**
           * Choose project to redirect to: first accessible project, or first project as fallback
           *
           * TODO: in cases where a user has no access to any project e.g., was invited to a workspace and
           * their single project access is limited, we need to redirect them somewhere to be able to create
           * a new workspace with their same account e.g., for their own projects
           */
          const targetProject =
            accessibleProjects.length > 0
              ? accessibleProjects[0]
              : workspaceProjectsResult.data.projects[0];

          const workspacePath = ROUTES.overview
            .replace(':workspace', selectedWorkspace.slug)
            .replace(':project', targetProject.slug);

          return {
            redirect: {
              destination: workspacePath,
              permanent: false,
            },
          };
        }

        return {
          redirect: {
            destination: ROUTES.onboarding,
            permanent: false,
          },
        };
      }

      default:
        return assertNever(workspaceProjectsResult);
    }
  } catch (error) {
    log.error('Failed to fetch workspaces:', error);
    throw new Error('Failed to fetch workspaces');
  }
});

const Page = () => null;

export default withUser({
  whenAuthed: AuthAction.RENDER,
  whenUnauthedAfterInit: AuthAction.REDIRECT_TO_LOGIN,
})(Page);
