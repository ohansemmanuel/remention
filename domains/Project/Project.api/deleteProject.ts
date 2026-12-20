import { getAuth } from 'firebase/auth';
import axios, { AxiosError } from 'axios';

import { responseTypes } from '@app/constants/server';
import { ProjectId } from '../Project.types/ProjectId';

type DeleteProjectParams = {
  projectId: ProjectId;
};

type DeleteProjectResponse = {
  type: 'SUCCESS';
  message: string;
};

type DeleteProjectError = {
  type:
    | 'too_many_requests'
    | 'resource_not_found'
    | 'bad_request'
    | 'internal_error'
    | 'unauthorized';
  message: string;
  details?: string[];
};

export const deleteProject = async (params: DeleteProjectParams) => {
  try {
    const auth = getAuth();
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

    const response = await axios.delete<DeleteProjectResponse>('/api/project', {
      data: params,
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'Content-Type': 'application/json',
      },
    });

    return { type: 'success', data: response.data } as const;
  } catch (error) {
    if (error instanceof AxiosError) {
      const data = error.response?.data as DeleteProjectError;

      switch (data.type) {
        case responseTypes.RATE_LIMITED:
          return {
            type: 'rate_limited',
            message:
              data.message ||
              'You recently deleted a project. Please wait 72 hours before deleting another project.',
          } as const;

        case responseTypes.NOT_FOUND:
          return {
            type: 'not_found',
            message: data.message || 'Project not found',
          } as const;

        case responseTypes.BAD_REQUEST:
          return {
            type: 'validation_error',
            errors: data.details || ['Invalid form data'],
          } as const;

        case responseTypes.UNAUTHORIZED:
          return {
            type: 'unauthorized',
            message: data.message || 'Unauthorized',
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
