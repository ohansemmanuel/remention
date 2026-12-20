import { AuthAction, withUser, withUserTokenSSR } from 'next-firebase-auth';

import { Mentions, MentionsProps } from 'features/Mentions';

import { ROUTES } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectService } from '@app/domains/Project/Project.service';
import { findWorkspaceProjectBySlug } from '@app/domains/Project/Project.utils/findWorkspaceProjectBySlug';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { WorkspaceMemberProjectAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberProjectAccessService';
import { filterProjectsByUserAccess } from '@app/utils/filterProjectsByUserAccess';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';

export const getServerSideProps = withUserTokenSSR({
  whenUnauthed: AuthAction.REDIRECT_TO_LOGIN,
})(async ({ user, query }) => {
  const workspace = query.workspace?.toString();
  const project = query.project?.toString();

  if (!user?.id) {
    throw new Error('User not found');
  }

  const uid = user.id as UserId;

  if (!workspace || !project) {
    // Should never happen as per Next.js router
    return {
      redirect: {
        destination: ROUTES.notFound,
        permanent: false,
      },
    };
  }

  sendServerProductAnalytics.trackPageView({
    userId: uid,
    name: 'Mentions',
  });

  const [workspaceProjectsResult, workspaces] = await Promise.all([
    ProjectService.getProjectsByWorkspaceSlug(workspace),
    WorkspaceService.getUserWorkspaces(uid),
  ]);

  await sendServerProductAnalytics.flush();

  switch (workspaceProjectsResult.type) {
    case 'workspace_not_found':
      return {
        redirect: {
          destination: ROUTES.notFound,
          permanent: false,
        },
      };

    case 'success': {
      // Resolve the project within the URL's workspace (slugs are unique per workspace only)
      const projectResult = findWorkspaceProjectBySlug(
        workspaceProjectsResult.data.projects,
        project
      );

      switch (projectResult.type) {
        case 'project_not_found':
          return {
            redirect: {
              destination: ROUTES.notFound,
              permanent: false,
            },
          };

        case 'success': {
          const hasProjectAccess = await WorkspaceMemberProjectAccessService.hasUserProjectAccess(
            uid,
            projectResult.data.id,
            workspaceProjectsResult.data.workspace.id
          );

          if (!hasProjectAccess) {
            console.warn('User does not have access to project', {
              userId: uid,
              project: projectResult.data.id,
            });

            return {
              redirect: {
                destination: ROUTES.projectAccessDenied,
                permanent: false,
              },
            };
          }

          // Get workspace members for access filtering
          const workspaceMembers = await WorkspaceMemberService.getWorkspaceMembers(
            workspaceProjectsResult.data.workspace.id
          );

          // Filter projects based on user access
          const accessibleProjects = await filterProjectsByUserAccess({
            projects: workspaceProjectsResult.data.projects,
            workspaceMembers,
            userId: uid,
            workspaceId: workspaceProjectsResult.data.workspace.id,
          });

          return {
            props: {
              workspaces,
              projects: accessibleProjects,
              workspace: workspaceProjectsResult.data.workspace,
            },
          };
        }

        default:
          return assertNever(projectResult);
      }
    }

    default:
      return assertNever(workspaceProjectsResult);
  }
});

export default withUser<MentionsProps>({
  whenAuthed: AuthAction.RENDER,
  whenUnauthedAfterInit: AuthAction.REDIRECT_TO_LOGIN,
})(Mentions);
