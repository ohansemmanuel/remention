import { Logger } from 'tslog';
import { workflowTempStore } from '@app/utils/workflowTempStore';

const logger = new Logger({ name: 'retrieve-potential-large-data-response' });

/**
 * Helper function to retrieve data from deterministic response structure
 */
export const retrievePotentialLargeDataResponse = async <T>(
  response: { type: 'data'; data: T } | { type: 'url'; url: string },
  stepName: string
): Promise<T> => {
  switch (response.type) {
    case 'url': {
      logger.info(`Fetching ${stepName} results from the workflow temp store`, {
        storageUrl: response.url,
      });

      return workflowTempStore.get<T>(response.url);
    }

    case 'data': {
      return response.data;
    }
  }
};
