import { useQuery } from 'react-query';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';

import { SourceType, SourceStatus } from '../Sources.types/SourceDTO';
import { getProjectSources, getProjectSourcesQueryKey } from './getProjectSources';

export const useProjectSources = (projectId: ProjectId, type: SourceType, status?: SourceStatus) =>
  useQuery({
    queryKey: getProjectSourcesQueryKey([projectId, type, status]),
    queryFn: () => getProjectSources(projectId, type, status),
    enabled: !!projectId,
  });
