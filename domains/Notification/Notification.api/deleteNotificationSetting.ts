import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { NotificationSettingId } from '../Notification.types/NotificationSettingId';

type DeleteNotificationSettingParams = {
  projectId: ProjectId;
  settingId: NotificationSettingId;
};

export const deleteNotificationSetting = async ({
  projectId,
  settingId,
}: DeleteNotificationSettingParams) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  return axios
    .delete<{ type: 'success' }>(`/api/project/${projectId}/notification-settings/${settingId}`, {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    })
    .then((response) => response.data);
};
