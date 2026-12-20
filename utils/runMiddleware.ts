import { NextApiRequest, NextApiResponse } from 'next';

type Callback<T, U = void> = (
  req: NextApiRequest,
  res: NextApiResponse,
  cb: (res: T | undefined) => void
) => U | Promise<U>;

/**
 * Helper method to wait for a middleware to execute before continuing
 * And to throw an error when an error happens in a middleware
 * @see https://nextjs.org/docs/api-routes/api-middlewares
 */
export const runMiddleware = <T, U = void>(
  req: NextApiRequest,
  res: NextApiResponse,
  fn: Callback<T, U>
) =>
  new Promise<T | void>((resolve, reject) => {
    fn(req, res, (result: T | undefined) => {
      if (result instanceof Error) {
        return reject(result);
      }

      return resolve(result);
    });
  });
