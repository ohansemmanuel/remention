import { useRouter } from 'next/router';
import { Stack, Text, Title, Container } from '@mantine/core';
import { AuthAction, withUser, withUserTokenSSR } from 'next-firebase-auth';

import { ROUTES } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { Layout } from '@app/ui-lib/components/Layout';
import { UserId } from '@app/domains/User/User.types/UserId';
import { Project } from '@app/domains/Project/Project.types/Project';
import { ProjectService } from '@app/domains/Project/Project.service';
import { findWorkspaceProjectBySlug } from '@app/domains/Project/Project.utils/findWorkspaceProjectBySlug';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { useShowCookieYesRevisit } from '@app/utils/useShowCookieYesRevisit';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { WorkspaceUsage } from '@app/domains/Workspace/Workspace.types/WorkspaceUsage';
import { SubtleGradientContainer } from '@app/ui-lib/components/SubtleGradientContainer';
import { WorkspaceMember } from '@app/domains/Workspace/Workspace.types/WorkspaceMember';
import { WorkspaceUsageService } from '@app/domains/Workspace/Workspace.service/WorkspaceUsageService';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { WorkspaceMemberProjectAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberProjectAccessService';
import { filterProjectsByUserAccess } from '@app/utils/filterProjectsByUserAccess';
import { PaymentService } from '@app/domains/Payment/Payment.service';
import { LemonsqueezyInvoice } from '@app/domains/Payment/Payment.schema/lemonsqueezy';

import { Settings as SettingsContent } from 'features/Settings';

type SettingsProps = {
  projects: Project[];
  workspace: Workspace;
  workspaces: Workspace[];
  workspaceUsage: WorkspaceUsage;
  workspaceMembers: WorkspaceMember[];
  recentInvoices: LemonsqueezyInvoice[];
};

const Settings = ({
  projects,
  workspace,
  workspaces,
  workspaceUsage,
  workspaceMembers,
  recentInvoices,
}: SettingsProps) => {
  const router = useRouter();
  const projectSlug = router.query.project?.toString().toLowerCase();
  const activeProject = projects.find((p) => p.slug === projectSlug);

  useShowCookieYesRevisit();

  if (!activeProject) {
    throw new Error('Project not found');
  }

  return (
    <Layout variant="app" flush projects={projects} workspace={workspace} workspaces={workspaces}>
      <SubtleGradientContainer.Header mih="15vh">
        <Stack spacing="xs">
          <Title order={1} align="center">
            Settings
          </Title>
          <Text size="sm" color="dimmed">
            Manage your workspace settings
          </Text>
        </Stack>
      </SubtleGradientContainer.Header>

      <SubtleGradientContainer.Body>
        <Container size="sm">
          <SettingsContent
            project={activeProject}
            workspaceUsage={workspaceUsage}
            workspaceMembers={workspaceMembers}
            recentInvoices={recentInvoices}
          />
        </Container>
      </SubtleGradientContainer.Body>
    </Layout>
  );
};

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
    name: 'Settings',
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
          const [workspaceUsage, workspaceMembers, workspaces, invoices] = await Promise.all([
            WorkspaceUsageService.getUsage(workspaceId),
            WorkspaceMemberService.getWorkspaceMembers(workspaceId),
            WorkspaceService.getUserWorkspaces(uid),
            PaymentService.getUserSubscriptionInvoices({ uid, limit: 3 }),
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
              workspaceUsage,
              workspaceMembers,
              projects: accessibleProjects,
              recentInvoices: invoices ?? [],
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

export default withUser<SettingsProps>({
  whenAuthed: AuthAction.RENDER,
  whenUnauthedAfterInit: AuthAction.REDIRECT_TO_LOGIN,
})(Settings);
