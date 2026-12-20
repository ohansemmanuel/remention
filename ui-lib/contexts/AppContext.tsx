import { createContext, useContext, PropsWithChildren, useMemo } from 'react';
import { Project } from '@app/domains/Project/Project.types/Project';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';

type AppContextValue = {
  projects: Project[];
  workspace: Workspace;
  workspaces: Workspace[];
  currentProject: Project | null;
};

const AppContext = createContext<AppContextValue | null>(null);

type AppProviderProps = PropsWithChildren<{
  projects: Project[];
  workspace: Workspace;
  workspaces: Workspace[];
  currentProjectSlug: string | null;
}>;

/**
 * Global app context for logged in views. Provides:
 * - projects
 * - workspace
 * - workspaces
 * - currentProject
 */
export const AppProvider = ({
  children,
  projects,
  workspace,
  workspaces,
  currentProjectSlug,
}: AppProviderProps) => {
  const currentProject = useMemo(() => {
    if (!currentProjectSlug) {
      /**
       * Possible when a user is just onboarding
       */
      return null;
    }

    const project = projects.find((project) => project.slug === currentProjectSlug);

    if (!project) {
      return null;
    }

    return project;
  }, [currentProjectSlug, projects]);

  const value = useMemo(
    () => ({
      projects,
      workspace,
      workspaces,
      currentProject,
    }),
    [projects, workspace, workspaces, currentProject]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = () => {
  const context = useContext(AppContext);

  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
