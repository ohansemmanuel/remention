import { isBrowser } from './isBrowser';
import { isLocalEnv } from './isLocalEnv';

export const isBrowserLocalEnv = () => {
  if (!isBrowser()) {
    return false;
  }

  return isLocalEnv();
};
