import { useRouter } from 'next/router';
import { ReactFlowProvider } from '@xyflow/react';

import { Layout } from '@app/ui-lib/components/Layout';
import { Project } from '@app/domains/Project/Project.types/Project';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { Automation } from '@app/domains/Automations/Automation.types/Automation';

import { AutomationCanvasContainer } from './AutomationCanvasContainer';

export type CreateOrEditAutomationProps = {
  projects: Project[];
  workspace: Workspace;
  workspaces: Workspace[];
  automation: Automation | null;
};

export const CreateOrEditAutomation = ({
  projects,
  workspace,
  workspaces,
  automation,
}: CreateOrEditAutomationProps) => {
  const router = useRouter();
  const projectSlug = router.query.project?.toString().toLowerCase();
  const activeProject = projects.find((p) => p.slug === projectSlug);

  if (!activeProject) {
    throw new Error('Project not found');
  }

  return (
    <Layout variant="app" flush projects={projects} workspace={workspace} workspaces={workspaces}>
      <ReactFlowProvider>
        <AutomationCanvasContainer activeProject={activeProject} automation={automation} />
      </ReactFlowProvider>
    </Layout>
  );
};
