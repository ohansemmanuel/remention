import { useRouter } from 'next/router';
import { useDisclosure } from '@mantine/hooks';
import { IconPlus } from '@tabler/icons-react';
import { Box, Group, Space, Title } from '@mantine/core';

import { Project } from '@app/domains/Project/Project.types/Project';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { ProjectCard } from '@app/domains/Project/Project.components/ProjectCard';
import { WorkspaceUsage } from '@app/domains/Workspace/Workspace.types/WorkspaceUsage';
import { CreateNewProjectPopup } from '@app/domains/Project/Project.components/CreateNewProject/popup';
import { ProjectLimitsReachedPopup } from '@app/domains/Project/Project.components/ProjectLimitsReached/Popup';

type ProjectsOverviewProps = {
  workspace: Workspace;
  projects: Project[];
  activeProject: Project | null;
  workspaceUsage: WorkspaceUsage;
};

export const ProjectsOverview = ({
  workspace,
  projects,
  activeProject,
  workspaceUsage,
}: ProjectsOverviewProps) => {
  const router = useRouter();

  const [
    isProjectsLimitReachedModalOpen,
    { open: openProjectsLimitReachedModal, close: closeProjectsLimitReachedModal },
  ] = useDisclosure(false);
  const [isNewProjectModalOpen, { open: openNewProjectModal, close: closeNewProjectModal }] =
    useDisclosure(false);

  const isProjectsLimitReached = workspaceUsage.currentProjects >= workspaceUsage.maxProjects;

  const subscriptionTier =
    workspace.subscription.type === 'PAID_TIER' ? workspace.subscription.tier : undefined;

  return (
    <>
      <Box>
        <Group>
          <Title order={2} size="md">
            Projects
          </Title>

          <TranslucentButton
            ml="auto"
            color="pink"
            onClick={() => {
              if (isProjectsLimitReached) {
                openProjectsLimitReachedModal();
              } else {
                openNewProjectModal();
              }
            }}
            leftIcon={<IconPlus size={18} />}
          >
            New Project
          </TranslucentButton>
        </Group>

        <Space h="xl" />

        <Group spacing="xs">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              isActive={activeProject?.id === project.id}
              onClick={() => router.push(`/${workspace.slug}/${project.slug}/settings`)}
            />
          ))}
        </Group>
      </Box>

      <CreateNewProjectPopup
        workspace={workspace}
        isOpen={isNewProjectModalOpen}
        onClose={closeNewProjectModal}
        subscriptionTier={subscriptionTier}
        maxKeywords={workspaceUsage.maxKeywords}
      />

      <ProjectLimitsReachedPopup
        subscriptionTier={subscriptionTier}
        isOpen={isProjectsLimitReachedModalOpen}
        onClose={closeProjectsLimitReachedModal}
        maxProjects={workspaceUsage.maxProjects}
      />
    </>
  );
};
