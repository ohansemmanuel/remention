import { Project } from '@app/domains/Project/Project.types/Project';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { WorkspaceUsage } from '@app/domains/Workspace/Workspace.types/WorkspaceUsage';

import { OnboardedOverview } from './Onboarded/Overview';

export type OverviewProps = {
  projects: Project[];
  workspace: Workspace;
  keywordsCount: number;
  workspaces: Workspace[];
  workspaceUsage: WorkspaceUsage;
};

export const Overview = ({
  projects,
  workspace,
  workspaces,
  keywordsCount,
  workspaceUsage,
}: OverviewProps) => (
  <OnboardedOverview
    projects={projects}
    workspace={workspace}
    workspaces={workspaces}
    keywordsCount={keywordsCount}
    workspaceUsage={workspaceUsage}
  />
);
