import axios from 'axios';
import { getAuth } from 'firebase/auth';

type DeleteLabelParams = {
  labelId: string;
  projectId: string;
};

type DeleteLabelSuccess = {
  type: 'success';
};

type DeleteLabelError = {
  type: 'error';
  message: string;
};

type DeleteLabelResponse = DeleteLabelSuccess | DeleteLabelError;

export const deleteLabel = async ({
  labelId,
  projectId,
}: DeleteLabelParams): Promise<DeleteLabelResponse> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  try {
    const response = await axios.delete<DeleteLabelSuccess>(`/api/project/${projectId}/labels`, {
      headers: { Authorization: token ? `Bearer ${token}` : '' },
      params: { labelId },
    });

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const errorData = error.response?.data as { message?: string } | undefined;
      const errorMessage = errorData?.message || 'Error deleting label';
      return {
        type: 'error',
        message: errorMessage,
      };
    }
    return {
      type: 'error',
      message: 'Unexpected error occurred',
    };
  }
};
