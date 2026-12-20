import { useQuery } from 'react-query';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';

import {
  getNotificationSettings,
  getNotificationSettingsQueryKey,
} from '../Notification.api/getNotificationSettings';

export const useNotificationSettings = (projectId: ProjectId) => {
  return useQuery({
    queryKey: getNotificationSettingsQueryKey([projectId]),
    queryFn: () => getNotificationSettings(projectId),
    select: (response) => response.data,
    enabled: !!projectId,
  });
};
