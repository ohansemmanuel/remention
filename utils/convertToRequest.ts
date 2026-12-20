import { NextApiRequest } from 'next';

export const convertToRequest = (req: NextApiRequest): Request => {
  const host = req.headers.host || 'localhost:3000';
  const protocol = req.headers['x-forwarded-proto'] || 'http';

  const url = `${protocol}://${host}${req.url}`;

  const headers = new Headers();

  Object.entries(req.headers).forEach(([key, value]) => {
    if (value === undefined) return;

    if (Array.isArray(value)) {
      value.forEach((v) => headers.append(key, v));
    } else {
      headers.set(key, value);
    }
  });

  let body: BodyInit | null = null;

  if (req.method !== 'GET' && req.method !== 'HEAD' && req.body) {
    if (typeof req.body === 'object' && req.body !== null) {
      body = JSON.stringify(req.body);

      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
    } else {
      body = req.body;
    }
  }

  const request = new Request(url, {
    body,
    headers,
    method: req.method,
  });

  return request;
};
