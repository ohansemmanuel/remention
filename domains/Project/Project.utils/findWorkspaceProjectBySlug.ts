import { Project } from '../Project.types/Project';

/**
 * Resolves a project slug from the URL within the URL's workspace. Project slugs are
 * only unique per workspace, so a global slug lookup could return another workspace's
 * project. Same result shape as ProjectService.getProjectBySlug.
 */
export const findWorkspaceProjectBySlug = (projects: Project[], slug: string) => {
  const project = projects.find((workspaceProject) => workspaceProject.slug === slug);

  if (!project) {
    return { type: 'project_not_found' } as const;
  }

  return { type: 'success', data: project } as const;
};
