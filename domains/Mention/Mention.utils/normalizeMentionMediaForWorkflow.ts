import { isArray, sift, trim } from 'radash';

import { isRecord } from '@app/utils/isRecord';

export type TriggerMedia = {
  type: 'image' | 'video';
  url: string;
};

const toNormalizedUrl = (value: unknown): string | null => {
  if (typeof value !== 'string') {
    return null;
  }

  const normalized = trim(value);

  if (normalized.length === 0 || normalized.toLowerCase() === 'null') {
    return null;
  }

  return normalized;
};

const normalizeUrlList = (value: unknown): string[] => {
  if (isArray(value)) {
    return sift(value.map((item) => toNormalizedUrl(item)));
  }

  const normalized = toNormalizedUrl(value);

  return normalized ? [normalized] : [];
};

const createTriggerMedia = (type: TriggerMedia['type'], url: string): TriggerMedia => ({
  type,
  url,
});

const normalizeCanonicalTriggerMedia = (value: unknown): TriggerMedia[] => {
  if (!isArray(value)) {
    return [];
  }

  return value.reduce<TriggerMedia[]>((result, item) => {
    if (!isRecord(item)) {
      return result;
    }

    const { type, url } = item;
    const normalizedUrl = toNormalizedUrl(url);

    if ((type === 'image' || type === 'video') && normalizedUrl) {
      result.push(createTriggerMedia(type, normalizedUrl));
    }

    return result;
  }, []);
};

/**
 * IMPORTANT RATIONALE:
 * Mentions are stored in Firestore with BrightData-style media:
 * `{ media: { images: string[] | null, videos: string[] | null } }`.
 *
 * Automation workflow triggers, however, validate against the canonical trigger contract:
 * `{ media: Array<{ type: 'image' | 'video'; url: string }> | null }`.
 *
 * Payloads like `{ media: { images: "null", videos: "null" } }` forwarded as-is fail
 * schema validation ("media must be an array type"), and the automation run exits early.
 *
 * We normalize at dispatch time so mention storage remains unchanged while ensuring the workflow
 * always receives its source-of-truth media shape. This also sanitizes malformed string values and
 * supports both legacy (`images/videos`) and already-canonical media payloads.
 */
export const normalizeMentionMediaForWorkflow = (
  media: unknown
): TriggerMedia[] | null | undefined => {
  if (media === undefined) {
    return undefined;
  }

  if (media === null) {
    return null;
  }

  const canonicalMedia = normalizeCanonicalTriggerMedia(media);

  if (canonicalMedia.length > 0) {
    return canonicalMedia;
  }

  if (!isRecord(media)) {
    return null;
  }

  const images = normalizeUrlList(media.images).map((url) => createTriggerMedia('image', url));
  const videos = normalizeUrlList(media.videos).map((url) => createTriggerMedia('video', url));
  const normalizedMedia = [...images, ...videos];

  return normalizedMedia.length > 0 ? normalizedMedia : null;
};
