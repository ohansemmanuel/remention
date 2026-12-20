import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

type CheckSlugSuccessResponse = {
  type: 'success';
  message: string;
};

type CheckSlugErrorResponse = {
  type: 'slug_already_exists';
  message: string;
};

type CheckSlugResponse = CheckSlugSuccessResponse | CheckSlugErrorResponse;

export const checkSlugAvailability = async ({
  slug,
  workspaceId,
}: {
  slug: string;
  workspaceId: WorkspaceId;
}): Promise<CheckSlugResponse> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const params = { slug, workspaceId };

  return axios
    .get<CheckSlugResponse>('/api/project/slug/availability', {
      params,
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    })
    .then((response) => response.data)
    .catch((error) => {
      /**
       * Handle the case where the slug is already taken
       */
      if (error.response?.status === 400 && error.response?.data) {
        return error.response.data;
      }

      throw error;
    });
};

type Options = Parameters<typeof checkSlugAvailability>;

export const checkSlugAvailabilityQueryKey = (options: Options) =>
  [QUERY_KEYS.PROJECT_SLUG_AVAILABILITY, ...(options || [])] as const;
