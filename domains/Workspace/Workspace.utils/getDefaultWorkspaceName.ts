import { APP_NAME } from '@app/constants/app';
import { getFirstAndLastName } from '@app/utils/getFirstAndLastName';

/**
 * Name of the workspace created for a new user, e.g. "Jane's Remention"
 */
export const getDefaultWorkspaceName = (fullName?: string | null): string => {
  const [firstName] = getFirstAndLastName(fullName);

  return `${firstName}${firstName.endsWith('s') ? "'" : "'s"} ${APP_NAME}`;
};
