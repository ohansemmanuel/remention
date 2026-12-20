import { useQuery } from 'react-query';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { useIsDoNotExposeToClientPath } from '@app/utils/isDoNotExposeToClientPath';

import { getCustomTones } from './getCustomTones';
import { getCustomTonesQueryKey } from './getCustomTones';

export const useCustomTones = (projectId: ProjectId) => {
  const isDoNotExposeToClientPath = useIsDoNotExposeToClientPath();

  const query = useQuery(getCustomTonesQueryKey([projectId]), () => getCustomTones(projectId), {
    // Custom tones are not updated often, so we can cache them indefinitely
    staleTime: Infinity,
    // Don't refetch custom tones
    refetchOnWindowFocus: true,
    enabled: !isDoNotExposeToClientPath,
  });

  return query;
};
