import { useQuery } from 'react-query';
import { Project } from '@app/domains/Project/Project.types/Project';
import { getProjectKeywords, getProjectKeywordsQueryKey } from '../Keyword.api/getProjectKeywords';

export const useProjectKeywords = (project?: Project | null) => {
  if (!project) {
    throw new Error('Project is required');
  }

  return useQuery({
    queryKey: getProjectKeywordsQueryKey([project.id]),
    queryFn: () => getProjectKeywords(project.id),
    select: (response) => response.data,
    enabled: !!project,
  });
};
