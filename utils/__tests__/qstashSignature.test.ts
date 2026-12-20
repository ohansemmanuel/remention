import { createHash, createHmac } from 'crypto';

import { verifyQStashSignature } from '../qstashSignature';

const CURRENT_KEY = 'current-signing-key';
const NEXT_KEY = 'next-signing-key';

const base64Url = (value: string | Buffer) => Buffer.from(value).toString('base64url');

const sign = (claims: Record<string, unknown>, key: string, alg = 'HS256') => {
  const header = base64Url(JSON.stringify({ alg, typ: 'JWT' }));
  const payload = base64Url(JSON.stringify(claims));
  const signature = createHmac('sha256', key).update(`${header}.${payload}`).digest('base64url');

  return `${header}.${payload}.${signature}`;
};

const bodyHash = (body: string) => createHash('sha256').update(body).digest('base64url');

const now = () => Math.floor(Date.now() / 1000);

describe('verifyQStashSignature', () => {
  const body = JSON.stringify({ hello: 'world' });
  const validClaims = { iss: 'Upstash', exp: now() + 300, nbf: now() - 1, body: bodyHash(body) };

  beforeAll(() => {
    process.env.QSTASH_CURRENT_SIGNING_KEY = CURRENT_KEY;
    process.env.QSTASH_NEXT_SIGNING_KEY = NEXT_KEY;
  });

  afterAll(() => {
    delete process.env.QSTASH_CURRENT_SIGNING_KEY;
    delete process.env.QSTASH_NEXT_SIGNING_KEY;
  });

  it('accepts a signature from the current or next key', () => {
    expect(verifyQStashSignature({ body, signature: sign(validClaims, CURRENT_KEY) })).toBe(true);
    expect(verifyQStashSignature({ body, signature: sign(validClaims, NEXT_KEY) })).toBe(true);
  });

  it('rejects missing, malformed or wrongly signed signatures', () => {
    expect(verifyQStashSignature({ body, signature: undefined })).toBe(false);
    expect(verifyQStashSignature({ body, signature: 'not-a-jwt' })).toBe(false);
    expect(verifyQStashSignature({ body, signature: sign(validClaims, 'other-key') })).toBe(false);
    expect(verifyQStashSignature({ body, signature: sign(validClaims, CURRENT_KEY, 'none') })).toBe(
      false
    );
  });

  it('rejects a tampered body, expired token or wrong issuer', () => {
    const signature = sign(validClaims, CURRENT_KEY);

    expect(verifyQStashSignature({ body: '{"hello":"there"}', signature })).toBe(false);
    expect(
      verifyQStashSignature({
        body,
        signature: sign({ ...validClaims, exp: now() - 1 }, CURRENT_KEY),
      })
    ).toBe(false);
    expect(
      verifyQStashSignature({
        body,
        signature: sign({ ...validClaims, iss: 'Other' }, CURRENT_KEY),
      })
    ).toBe(false);
  });
});
