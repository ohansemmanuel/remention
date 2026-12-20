import { AuthAction, withUser, withUserTokenSSR } from 'next-firebase-auth';

import { ROUTES } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectService } from '@app/domains/Project/Project.service';
import { findWorkspaceProjectBySlug } from '@app/domains/Project/Project.utils/findWorkspaceProjectBySlug';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';

import { WorkspaceUsageService } from '@app/domains/Workspace/Workspace.service/WorkspaceUsageService';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { WorkspaceMemberProjectAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberProjectAccessService';

import { Automations, AutomationsProps } from 'features/Automations';

export const getServerSideProps = withUserTokenSSR({
  whenUnauthed: AuthAction.REDIRECT_TO_LOGIN,
})(async ({ user, query }) => {
  if (!user?.id) {
    throw new Error('User not found');
  }

  const uid = user.id as UserId;

  const workspace = query.workspace?.toString();
  const project = query.project?.toString();

  if (!workspace || !project) {
    return {
      redirect: {
        destination: ROUTES.notFound,
        permanent: false,
      },
    };
  }

  sendServerProductAnalytics.trackPageView({
    userId: uid,
    name: 'Automations',
  });

  const workspaceProjectsResult = await ProjectService.getProjectsByWorkspaceSlug(workspace);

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

          const workspaceId = workspaceProjectsResult.data.workspace.id;
          const [workspaceUsage, workspaceMembers, workspaces] = await Promise.all([
            WorkspaceUsageService.getUsage(workspaceId),
            WorkspaceMemberService.getWorkspaceMembers(workspaceId),
            WorkspaceService.getUserWorkspaces(uid),
          ]);

          if (!workspaceUsage) {
            console.error('Workspace usage not found');
            return {
              redirect: {
                destination: ROUTES.notFound,
                permanent: false,
              },
            };
          }

          return {
            props: {
              workspaces,
              workspaceUsage,
              workspaceMembers,
              projects: workspaceProjectsResult.data.projects,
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

export default withUser<AutomationsProps>({
  whenAuthed: AuthAction.RENDER,
  whenUnauthedAfterInit: AuthAction.REDIRECT_TO_LOGIN,
})(Automations);
