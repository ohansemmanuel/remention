import DOMPurify from 'dompurify';

/**
 * Sanitises post HTML scraped from third-party sites (e.g. BrightData `post_text_html`)
 * before it is rendered with dangerouslySetInnerHTML.
 *
 * Only basic formatting tags are kept. Links keep `href` only if it is an absolute https
 * URL, and always open in a new tab with rel="noopener noreferrer nofollow". A relative
 * link (e.g. Reddit's `/r/subreddit` or `/u/user`) is made absolute against the post's
 * own https origin when `postUrl` is given, and dropped otherwise.
 *
 * Returns null where there is no DOM (server-side rendering): callers must then fall back
 * to plain text, never render the unsanitised HTML.
 */

const ALLOWED_TAGS = [
  'a',
  'b',
  'i',
  'p',
  'u',
  's',
  'br',
  'em',
  'li',
  'ol',
  'ul',
  'del',
  'div',
  'pre',
  'sub',
  'sup',
  'code',
  'span',
  'strong',
  'blockquote',
];

type Purifier = ReturnType<typeof DOMPurify>;

let purifier: Purifier | null = null;

// Origin relative links are resolved against, for the `sanitize` call in progress
let currentBaseOrigin: string | null = null;

const parseUrl = (href: string, base?: string) => {
  try {
    return new URL(href, base);
  } catch {
    return null;
  }
};

const getHttpsOrigin = (postUrl: string | undefined) => {
  const url = postUrl ? parseUrl(postUrl) : null;

  return url?.protocol === 'https:' ? url.origin : null;
};

/**
 * The link as an absolute https URL, or null if it isn't one (and can't be made one)
 */
const getSafeHref = (href: string) => {
  const absolute = parseUrl(href);

  if (absolute) {
    return absolute.protocol === 'https:' ? href : null;
  }

  const resolved = currentBaseOrigin ? parseUrl(href, currentBaseOrigin) : null;

  return resolved?.protocol === 'https:' ? resolved.toString() : null;
};

const getPurifier = (): Purifier | null => {
  if (typeof window === 'undefined') {
    return null;
  }

  if (!purifier) {
    // A dedicated instance so the hook below does not affect any other DOMPurify use
    const instance = DOMPurify(window);

    instance.addHook('afterSanitizeAttributes', (node) => {
      if (node.tagName !== 'A') {
        return;
      }

      const href = node.getAttribute('href');
      const safeHref = href ? getSafeHref(href) : null;

      if (safeHref) {
        node.setAttribute('href', safeHref);
      } else {
        node.removeAttribute('href');
      }

      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer nofollow');
    });

    purifier = instance;
  }

  return purifier.isSupported ? purifier : null;
};

export const sanitizePostHtml = (
  html: string,
  { postUrl }: { postUrl?: string } = {}
): string | null => {
  const instance = getPurifier();

  if (!instance) {
    return null;
  }

  // `sanitize` runs synchronously, so the hook sees this call's origin only
  currentBaseOrigin = getHttpsOrigin(postUrl);

  try {
    return instance.sanitize(html, {
      ALLOWED_TAGS,
      ALLOWED_ATTR: ['href'],
      ALLOW_DATA_ATTR: false,
    });
  } finally {
    currentBaseOrigin = null;
  }
};
