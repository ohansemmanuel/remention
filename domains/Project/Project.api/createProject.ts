import { getAuth } from 'firebase/auth';
import axios, { AxiosError } from 'axios';

import { responseTypes } from '@app/constants/server';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { ProjectId } from '../Project.types/ProjectId';

type CreateProjectParams = {
  name: string;
  slug: string;
  url: string;
  title: string;
  image: string | null;
  keywords: {
    value: string;
    query: string;
    ratingFocus: string;
  }[];
  description: string | null;
  workspaceId: WorkspaceId;
  createdBy: UserId;
  replyInstruction?: string | null;
};

type CreateProjectResponse = {
  type: typeof responseTypes.SUCCESS;
  message: string;
  id: ProjectId;
  slug: string;
};

type CreateProjectError = {
  type:
    | typeof responseTypes.SLUG_ALREADY_EXISTS
    | typeof responseTypes.BAD_REQUEST
    | typeof responseTypes.WORKSPACE_KEYWORD_LIMIT_REACHED
    | typeof responseTypes.WORKSPACE_PROJECT_LIMIT_REACHED;
  details?: string[];
  message?: string;
};

export const createProject = async (params: CreateProjectParams) => {
  try {
    const auth = getAuth();
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

    const response = await axios.post<CreateProjectResponse>('/api/project', params, {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    });

    return { type: 'success', data: response.data } as const;
  } catch (error) {
    if (error instanceof AxiosError) {
      const data = error.response?.data as CreateProjectError;

      switch (data.type) {
        case responseTypes.SLUG_ALREADY_EXISTS:
          return {
            type: 'slug_already_exists',
            message: data.message || 'A project with this slug already exists',
          } as const;

        case responseTypes.BAD_REQUEST:
          return {
            type: 'validation_error',
            errors: data.details || ['Invalid form data'],
          } as const;

        case responseTypes.WORKSPACE_KEYWORD_LIMIT_REACHED:
          return {
            type: 'workspace_keyword_limit_reached',
            message: data.message || 'Workspace keyword limit reached',
          } as const;

        case responseTypes.WORKSPACE_PROJECT_LIMIT_REACHED:
          return {
            type: 'workspace_project_limit_reached',
            message: data.message || 'Workspace project limit reached',
          } as const;

        default:
          return {
            type: 'unknown_error',
            message: 'An unexpected error occurred',
          } as const;
      }
    }

    return {
      type: 'unknown_error',
      message: 'An unexpected error occurred',
    } as const;
  }
};
