import Exa from 'exa-js';

import { validateEnv } from '@app/utils/validateEnv';

let client: Exa | undefined;

/**
 * Returns the shared Exa client, creating it on first use.
 * Throws "EXA_AI_API_KEY is not defined in environment variables" when the key is missing
 * (exa-js itself would complain about EXASEARCH_API_KEY, which this app doesn't use).
 */
export const getExa = (): Exa => {
  if (!client) {
    client = new Exa(validateEnv('EXA_AI_API_KEY'));
  }

  return client;
};

/**
 * Lazy Exa client. Importing this module doesn't need the API key: the client
 * is created (and the key checked) on the first property access.
 */
export const exa: Exa = new Proxy({} as Exa, {
  get(_target, property) {
    const instance = getExa();
    const value = Reflect.get(instance, property, instance);

    return typeof value === 'function' ? value.bind(instance) : value;
  },
});
