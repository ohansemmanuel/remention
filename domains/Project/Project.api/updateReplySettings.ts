import axios from 'axios';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';

type UpdateReplySettingsParams = {
  token: string;
  replyInstruction: string;
};

type UpdateReplySettingsResponse = {
  type: 'success';
  message: string;
};

export const updateReplySettings = async (
  projectId: ProjectId,
  params: UpdateReplySettingsParams
) =>
  axios
    .patch<UpdateReplySettingsResponse>(
      `/api/project/${projectId}/reply-settings`,
      {
        replyInstruction: params.replyInstruction,
      },
      {
        headers: {
          Authorization: params.token ? `Bearer ${params.token}` : '',
        },
      }
    )
    .then((response) => response.data);
