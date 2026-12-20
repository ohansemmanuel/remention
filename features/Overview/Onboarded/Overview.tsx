import { useRouter } from 'next/router';
import { Space, Stack, Text, Title } from '@mantine/core';

import { Layout } from '@app/ui-lib/components/Layout/Layout';
import { Project } from '@app/domains/Project/Project.types/Project';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { WorkspaceUsage } from '@app/domains/Workspace/Workspace.types/WorkspaceUsage';
import { SubtleGradientContainer } from '@app/ui-lib/components/SubtleGradientContainer';

import { StatsOverview } from './StatsOverview';
import { ProjectsOverview } from './ProjectsOverview';

type OnboardedOverviewProps = {
  projects: Project[];
  workspace: Workspace;
  workspaces: Workspace[];
  keywordsCount: number;
  workspaceUsage: WorkspaceUsage;
};

export const OnboardedOverview = ({
  projects,
  workspace,
  workspaces,
  keywordsCount,
  workspaceUsage,
}: OnboardedOverviewProps) => {
  const router = useRouter();

  const projectSlug = router.query.project?.toString().toLowerCase();
  const activeProject = projects.find((p) => p.slug === projectSlug) ?? null;

  return (
    <Layout variant="app" flush projects={projects} workspace={workspace} workspaces={workspaces}>
      <SubtleGradientContainer.Header mih="15vh">
        <Stack spacing="xs">
          <Title order={1} align="center">
            Overview
          </Title>
          <Text size="sm" color="dimmed">
            Your generated replies and distribution across platforms
          </Text>
        </Stack>
      </SubtleGradientContainer.Header>

      <SubtleGradientContainer.Body px="xl">
        <StatsOverview keywordsCount={keywordsCount} projectId={activeProject?.id ?? ''} />

        <Space h="xl" />
        <Space h="xl" />
        <Space h="xl" />

        <ProjectsOverview
          workspace={workspace}
          projects={projects}
          activeProject={activeProject}
          workspaceUsage={workspaceUsage}
        />
      </SubtleGradientContainer.Body>
    </Layout>
  );
};
