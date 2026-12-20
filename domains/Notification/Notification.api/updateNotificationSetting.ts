import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { NotificationSettingId } from '../Notification.types/NotificationSettingId';
import { NotificationSetting } from '../Notification.types/NotificationSetting';

type UpdateNotificationSettingParams = {
  projectId: ProjectId;
  settingId: NotificationSettingId;
  data: {
    keywordId?: KeywordId | 'all';
    relevance?: ('high' | 'medium' | 'low')[];
    enabled?: boolean;
    platformUserId?: string;
  };
};

type UpdateNotificationSettingResponse = {
  type: 'success';
  data: NotificationSetting;
};

export const updateNotificationSetting = async ({
  projectId,
  settingId,
  data,
}: UpdateNotificationSettingParams) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  return axios
    .put<UpdateNotificationSettingResponse>(
      `/api/project/${projectId}/notification-settings/${settingId}`,
      data,
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
        },
      }
    )
    .then((response) => response.data);
};
