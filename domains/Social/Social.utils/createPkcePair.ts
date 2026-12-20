import { createHash, randomBytes } from 'crypto';

/**
 * OAuth 2.0 PKCE (RFC 7636) pair for one authorization attempt.
 * The verifier stays on the server; the S256 challenge goes to the provider.
 */
export const createPkcePair = () => {
  // 32 random bytes encode to a 43-character base64url verifier (the RFC minimum)
  const codeVerifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');

  return { codeVerifier, codeChallenge };
};
