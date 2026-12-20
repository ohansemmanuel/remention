import { AuthAction, withUser, withUserTokenSSR } from 'next-firebase-auth';

import { ROUTES } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectService } from '@app/domains/Project/Project.service';
import { findWorkspaceProjectBySlug } from '@app/domains/Project/Project.utils/findWorkspaceProjectBySlug';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { WorkspaceMemberProjectAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberProjectAccessService';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';

import {
  CreateOrEditAutomation,
  CreateOrEditAutomationProps,
} from 'features/Automations/CreateOrEditAutomation';
import { AutomationService } from '@app/domains/Automations/Automation.service';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';

export const getServerSideProps = withUserTokenSSR({
  whenUnauthed: AuthAction.REDIRECT_TO_LOGIN,
})(async ({ user, query }) => {
  if (!user?.id) {
    throw new Error('User not found');
  }

  const id = query.id?.toString();

  if (!id) {
    /**
     * Should never happen
     */
    return {
      redirect: {
        destination: ROUTES.notFound,
        permanent: false,
      },
    };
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

          const [workspaces, automation] = await Promise.all([
            WorkspaceService.getUserWorkspaces(uid),
            ...(id !== 'new' ? [AutomationService.getAutomationById(id as AutomationId)] : []),
          ]);

          // The automation must belong to the project (and workspace) in the URL
          if (
            automation &&
            (automation.type === 'automation_not_found' ||
              automation.data.projectId !== projectResult.data.id ||
              automation.data.workspaceId !== workspaceProjectsResult.data.workspace.id)
          ) {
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
              automation: automation ? automation.data : null,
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

export default withUser<CreateOrEditAutomationProps>({
  whenAuthed: AuthAction.RENDER,
  whenUnauthedAfterInit: AuthAction.REDIRECT_TO_LOGIN,
})(CreateOrEditAutomation);
