import { AuthAction, withUser, withUserTokenSSR } from 'next-firebase-auth';

import { ROUTES } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectService } from '@app/domains/Project/Project.service';
import { AutomationService } from '@app/domains/Automations/Automation.service';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { WorkspaceMemberProjectAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberProjectAccessService';

export const getServerSideProps = withUserTokenSSR({
  whenUnauthed: AuthAction.REDIRECT_TO_LOGIN,
})(async ({ user, query }) => {
  if (!user?.id) {
    throw new Error('User not found');
  }

  const automationId = query.id?.toString();

  if (!automationId) {
    return {
      redirect: {
        destination: ROUTES.notFound,
        permanent: false,
      },
    };
  }

  const uid = user.id as UserId;

  const automationResult = await AutomationService.getAutomationById(automationId as AutomationId);

  if (automationResult.type === 'automation_not_found') {
    return {
      redirect: {
        destination: ROUTES.notFound,
        permanent: false,
      },
    };
  }

  const { projectId, workspaceId } = automationResult.data;

  const [projectResult, workspace] = await Promise.all([
    ProjectService.getProjectById(projectId),
    WorkspaceService.getWorkspaceById(workspaceId),
  ]);

  if (!workspace) {
    return {
      redirect: {
        destination: ROUTES.notFound,
        permanent: false,
      },
    };
  }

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
        workspace.id
      );

      if (!hasProjectAccess) {
        return {
          redirect: {
            destination: ROUTES.projectAccessDenied,
            permanent: false,
          },
        };
      }

      const duplicationResult = await AutomationService.duplicateAutomation({
        automationId: automationId as AutomationId,
        createdBy: uid,
      });

      if (duplicationResult.type === 'automation_not_found') {
        return {
          redirect: {
            destination: ROUTES.notFound,
            permanent: false,
          },
        };
      }

      const editPath = ROUTES.editAutomation
        .replace(':workspace', workspace.slug)
        .replace(':project', projectResult.data.slug)
        .replace(':automationId', duplicationResult.data.id.toString());

      return {
        redirect: {
          destination: editPath,
          permanent: false,
        },
      };
    }

    default:
      return assertNever(projectResult);
  }
});

const DuplicateAutomationPage = () => null;

export default withUser({
  whenAuthed: AuthAction.RENDER,
  whenUnauthedAfterInit: AuthAction.REDIRECT_TO_LOGIN,
})(DuplicateAutomationPage);
