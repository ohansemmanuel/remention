export const getNormalizedEnv = (env: 'dev' | 'prod') => {
  if (process.env.NODE_ENV !== 'production') {
    return 'dev';
  }

  return env;
};
