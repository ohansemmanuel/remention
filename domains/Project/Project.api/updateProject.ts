import axios from 'axios';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';

type UpdateProjectParams = {
  token: string;
  description: string;
  keywords: {
    value: string;
    query: string | null;
    ratingFocus: string | null;
  }[];
  replyInstruction: string;
};

type UpdateProjectResponse = {
  type: 'success';
  message: string;
};

export const updateProject = async (projectId: ProjectId, params: UpdateProjectParams) =>
  axios
    .patch<UpdateProjectResponse>(
      `/api/project/${projectId}`,
      {
        description: params.description,
        keywords: params.keywords,
        replyInstruction: params.replyInstruction,
      },
      {
        headers: {
          Authorization: params.token ? `Bearer ${params.token}` : '',
        },
      }
    )
    .then((response) => response.data);
