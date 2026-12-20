import { useRouter } from 'next/router';
import { Stack, Text, Title, Container, Space } from '@mantine/core';

import { Layout } from '@app/ui-lib/components/Layout';
import { Project } from '@app/domains/Project/Project.types/Project';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { WorkspaceUsage } from '@app/domains/Workspace/Workspace.types/WorkspaceUsage';
import { WorkspaceMember } from '@app/domains/Workspace/Workspace.types/WorkspaceMember';
import { SubtleGradientContainer } from '@app/ui-lib/components/SubtleGradientContainer';
import { StaticTemplates } from '@app/domains/Automations/Automations.components/StaticTemplates';
import { useAutomationBackground } from '@app/domains/Automations/Automation.hooks/useAutomationBackground';
import { AutomationBackgroundProvider } from '@app/domains/Automations/Automation.contexts/AutomationBackgroundContext';

import { RecentAutomationsDataLoader } from './RecentAutomationsDataLoader';

export type AutomationsProps = {
  projects: Project[];
  workspace: Workspace;
  workspaces: Workspace[];
  workspaceUsage: WorkspaceUsage;
  workspaceMembers: WorkspaceMember[];
};

const AutomationsContent = ({
  projects,
  workspace,
  workspaces,
}: Pick<AutomationsProps, 'projects' | 'workspace' | 'workspaces'>) => {
  const router = useRouter();
  const { backgroundColor } = useAutomationBackground();
  const projectSlug = router.query.project?.toString().toLowerCase();
  const activeProject = projects.find((p) => p.slug === projectSlug);

  if (!activeProject) {
    throw new Error('Project not found');
  }

  return (
    <Layout variant="app" flush projects={projects} workspace={workspace} workspaces={workspaces}>
      <SubtleGradientContainer.Header mih="15vh" bgColor={backgroundColor || 'transparent'}>
        <Stack spacing="xs">
          <Title order={1} align="center">
            Automations
          </Title>
          <Text size="sm" color="dimmed">
            Create and manage automated workflows
          </Text>
        </Stack>
      </SubtleGradientContainer.Header>

      <SubtleGradientContainer.Body bgColor={backgroundColor || 'transparent'}>
        <Container size="lg">
          <Stack spacing="xl">
            <StaticTemplates workspace={workspace} project={activeProject} />
            <Space h="xs" />
            <RecentAutomationsDataLoader workspace={workspace} project={activeProject} />
          </Stack>
        </Container>
      </SubtleGradientContainer.Body>
    </Layout>
  );
};

export const Automations = (props: AutomationsProps) => (
  <AutomationBackgroundProvider>
    <AutomationsContent {...props} />
  </AutomationBackgroundProvider>
);
