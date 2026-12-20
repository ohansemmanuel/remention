import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { SupportedMessagingIntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';

import { NotificationSetting } from '../Notification.types/NotificationSetting';

type CreateNotificationSettingParams = {
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  platform: SupportedMessagingIntegrationProvider;
  platformUserId: string;
  keywordId: KeywordId | 'all';
  relevance: ('high' | 'medium' | 'low')[];
};

type CreateNotificationSettingResponse = {
  type: 'success';
  data: NotificationSetting;
};

export const createNotificationSetting = async ({
  projectId,
  ...body
}: CreateNotificationSettingParams) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  return axios
    .post<CreateNotificationSettingResponse>(
      `/api/project/${projectId}/notification-settings`,
      body,
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
        },
      }
    )
    .then((response) => response.data);
};
