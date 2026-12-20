import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { NotificationSetting } from '../Notification.types/NotificationSetting';

type GetNotificationSettingsResponse = {
  type: 'success';
  data: NotificationSetting[];
};

export const getNotificationSettings = async (projectId: ProjectId) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  return axios
    .get<GetNotificationSettingsResponse>(`/api/project/${projectId}/notification-settings`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    })
    .then((response) => response.data);
};

type Options = Parameters<typeof getNotificationSettings>;

export const getNotificationSettingsQueryKey = (options: Options) =>
  [QUERY_KEYS.NOTIFICATION_SETTINGS, ...(options || [])] as const;
