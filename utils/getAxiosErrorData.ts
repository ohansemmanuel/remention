import { AxiosError } from 'axios';

export const getAxiosErrorData = (error: unknown) => {
  if (error instanceof AxiosError) {
    if (error.response) {
      return {
        data: error.response.data,
        status: error.response.status,
        statusText: error.response.statusText,
      };
    }

    if (error.request) {
      return {
        data: error.request,
      };
    }

    return {
      data: error.message,
    };
  }

  return error instanceof Error ? { message: error.message } : { message: 'Unknown error' };
};
