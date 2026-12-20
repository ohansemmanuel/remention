import { Logger } from 'tslog';

import { STORAGE_BUCKETS } from '@app/constants/storage';
import { getCustomNanoId } from '@app/utils/getCustomNanoId';
import { workflowTempStore } from '@app/utils/workflowTempStore';

const logger = new Logger({ name: 'handle-potential-large-data-response' });

const SAVE_ALL_DATA_IN_R2 = true;

/**
 * Helper function to handle large data responses by moving them to the workflow temp store
 * Returns deterministic output structure for consistent workflow execution
 */
export const handlePotentialLargeDataResponse = async <T>(
  data: T,
  stepName: string
): Promise<{ type: 'data'; data: T } | { type: 'url'; url: string }> => {
  const responseSize = Buffer.byteLength(JSON.stringify(data), 'utf8');
  const maxSize = 3 * 1024 * 1024; // 3MB in bytes
  const sizeInMB = (responseSize / (1024 * 1024)).toFixed(2);

  logger.info(`${stepName} response size`, {
    sizeInMB,
  });

  const isLarge = responseSize > maxSize;

  if (SAVE_ALL_DATA_IN_R2 || isLarge) {
    // Store large response in object storage (or Redis when object storage is not configured)
    const storageKey = `${STORAGE_BUCKETS.MENTIONS_WORKFLOW_TEMP}/${getCustomNanoId(40)}.json`;

    logger.info(`Storing large ${stepName} results in the workflow temp store`, {
      storageKey,
      sizeInMB,
    });

    await workflowTempStore.put(storageKey, data);

    return {
      type: 'url' as const,
      url: storageKey,
    };
  }

  return {
    type: 'data' as const,
    data,
  };
};
