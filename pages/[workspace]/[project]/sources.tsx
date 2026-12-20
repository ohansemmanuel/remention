import { useRouter } from 'next/router';
import { Stack, Text, Title, Container } from '@mantine/core';
import { AuthAction, withUser, withUserTokenSSR } from 'next-firebase-auth';

import { ROUTES } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { Layout } from '@app/ui-lib/components/Layout';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectService } from '@app/domains/Project/Project.service';
import { findWorkspaceProjectBySlug } from '@app/domains/Project/Project.utils/findWorkspaceProjectBySlug';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { SubtleGradientContainer } from '@app/ui-lib/components/SubtleGradientContainer';
import { Sources, SourcesProps } from '@app/domains/Sources/Sources.components/Sources';
import { WorkspaceUsageService } from '@app/domains/Workspace/Workspace.service/WorkspaceUsageService';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { WorkspaceMemberProjectAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberProjectAccessService';
import { filterProjectsByUserAccess } from '@app/utils/filterProjectsByUserAccess';

const Page = (props: SourcesProps) => {
  const router = useRouter();
  const projectSlug = router.query.project?.toString().toLowerCase();
  const activeProject = props.projects.find((p) => p.slug === projectSlug);

  if (!activeProject) {
    throw new Error('Project not found');
  }

  return (
    <Layout
      flush
      variant="app"
      projects={props.projects}
      workspace={props.workspace}
      workspaces={props.workspaces}
    >
      <SubtleGradientContainer.Header mih="15vh">
        <Stack spacing="xs">
          <Title order={1} align="center">
            Sources
          </Title>
          <Text size="sm" color="dimmed">
            Train AI agents on your data sources
          </Text>
        </Stack>
      </SubtleGradientContainer.Header>

      <SubtleGradientContainer.Body>
        <Container size="sm">
          <Sources {...props} activeProject={activeProject} />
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
    name: 'Sources',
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

export default withUser<SourcesProps>({
  whenAuthed: AuthAction.RENDER,
  whenUnauthedAfterInit: AuthAction.REDIRECT_TO_LOGIN,
})(Page);
