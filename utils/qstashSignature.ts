import { Logger } from 'tslog';
import { createHash, createHmac, timingSafeEqual } from 'crypto';

import { isRecord } from '@app/utils/isRecord';

const log = new Logger({ name: 'qstashSignature' });

const getSigningKeys = () =>
  [process.env.QSTASH_CURRENT_SIGNING_KEY, process.env.QSTASH_NEXT_SIGNING_KEY].filter(
    (key): key is string => Boolean(key)
  );

export const hasQStashSigningKeys = () => getSigningKeys().length === 2;

/**
 * Without signing keys, Upstash Workflow skips signature verification and anyone
 * could call workflow endpoints (and spend the instance's API credit). Outside
 * local development that's a misconfiguration, so callers should refuse the request.
 */
export const isMissingRequiredQStashSigningKeys = () => {
  if (hasQStashSigningKeys() || process.env.NODE_ENV === 'development') {
    return false;
  }

  log.error(
    'QSTASH_CURRENT_SIGNING_KEY and QSTASH_NEXT_SIGNING_KEY are not set: refusing workflow request'
  );

  return true;
};

const base64UrlDecode = (value: string) => Buffer.from(value, 'base64url');

const parseJwtPart = (value: string): unknown => {
  try {
    return JSON.parse(base64UrlDecode(value).toString('utf-8'));
  } catch {
    return null;
  }
};

const hasValidJwtSignature = (signingInput: string, signature: string, key: string) => {
  const expected = createHmac('sha256', key).update(signingInput).digest();
  const received = base64UrlDecode(signature);

  return expected.length === received.length && timingSafeEqual(expected, received);
};

type VerifyQStashSignatureParams = {
  /** The `Upstash-Signature` header */
  signature: string | string[] | undefined;
  /** The raw request body */
  body: string;
};

/**
 * Verifies a QStash `Upstash-Signature` JWT (HS256) against the current or next
 * signing key, the same checks as `Receiver.verify` from `@upstash/qstash`:
 * issuer, expiry, not-before and the SHA-256 hash of the body.
 */
export const verifyQStashSignature = ({ signature, body }: VerifyQStashSignatureParams) => {
  if (typeof signature !== 'string') {
    return false;
  }

  const [encodedHeader, encodedPayload, encodedSignature] = signature.split('.');

  if (!encodedHeader || !encodedPayload || !encodedSignature) {
    return false;
  }

  const header = parseJwtPart(encodedHeader);

  if (!isRecord(header) || header.alg !== 'HS256') {
    return false;
  }

  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const isSignedWithKnownKey = getSigningKeys().some((key) =>
    hasValidJwtSignature(signingInput, encodedSignature, key)
  );

  if (!isSignedWithKnownKey) {
    return false;
  }

  const payload = parseJwtPart(encodedPayload);

  if (!isRecord(payload) || payload.iss !== 'Upstash' || typeof payload.body !== 'string') {
    return false;
  }

  const now = Math.floor(Date.now() / 1000);

  if (typeof payload.exp === 'number' && payload.exp < now) {
    return false;
  }

  if (typeof payload.nbf === 'number' && payload.nbf > now) {
    return false;
  }

  const stripPadding = (value: string) => value.replace(/=+$/, '');
  const bodyHash = createHash('sha256').update(body, 'utf-8').digest('base64url');

  return stripPadding(payload.body) === stripPadding(bodyHash);
};
