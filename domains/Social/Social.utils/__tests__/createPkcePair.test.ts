/**
 * @jest-environment node
 */
import { createHash } from 'crypto';

import { createPkcePair } from '../createPkcePair';

describe('createPkcePair', () => {
  it('creates an RFC 7636 verifier with its S256 challenge', () => {
    const { codeVerifier, codeChallenge } = createPkcePair();

    expect(codeVerifier).toMatch(/^[A-Za-z0-9\-._~]{43,128}$/);
    expect(codeChallenge).toBe(createHash('sha256').update(codeVerifier).digest('base64url'));
  });

  it('creates a different verifier for every attempt', () => {
    expect(createPkcePair().codeVerifier).not.toBe(createPkcePair().codeVerifier);
  });
});
