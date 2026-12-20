import { NextRouter } from 'next/router';

export const getDefaultEnv = (r: NextRouter) => {
  if (r.query.env === 'dev') {
    return 'dev';
  }

  if (r.query.env === 'prod') {
    return 'prod';
  }

  if (process.env.NODE_ENV === 'production') {
    return 'prod';
  }

  return 'dev';
};
