import { MentionPlatform } from '../Mention.types/Mention';
import { PLATFORM_DOMAINS } from '../Mention.service/constant';

/**
 * A record where each key is a platform and the value is another record mapping specific domains to their valid URL path patterns.
 */
type PlatformUrlPatternConfig = {
  paths: string[];
  matchSubdomains?: boolean;
};

const PLATFORM_URL_PATTERNS_CONFIG: Record<
  MentionPlatform,
  Record<string, PlatformUrlPatternConfig>
> = {
  x: {
    'x.com': { paths: ['/[^/]+/status/\\d+'] },
    'twitter.com': { paths: ['/[^/]+/status/\\d+'] },
  },
  linkedin: {
    'linkedin.com': {
      paths: ['/posts/[^/]+', '/feed/update/[^/]+'],
      matchSubdomains: true,
    },
  },
  reddit: {
    'reddit.com': { paths: ['/r/[^/]+/comments/[^/]+', '/comments/[^/]+'] },
  },
  threads: {
    'threads.com': { paths: ['/@[^/]+/post/[^/]+'] },
  },
  bsky: {
    'bsky.app': { paths: ['/profile/[^/]+/post/[^/]+'] },
  },
  facebook: {
    'facebook.com': {
      paths: [
        '/(?:[^/]+/)?posts(?:/[^/]+)?',
        '/(?:[^/]+/)?videos(?:/[^/]+)?',
        '/(?:[^/]+/)?photos(?:/[^/]+)?',
        '/photo\\.php',
        '/permalink\\.php',
        '/story\\.php',
        '/watch(?:/[^/]+)?',
      ],
    },
  },
  tiktok: {
    'tiktok.com': { paths: ['/@[^/]+/video/[^/]+'], matchSubdomains: true },
  },
  instagram: {
    'instagram.com': { paths: ['/p/[^/]+', '/reel/[^/]+', '/tv/[^/]+'] },
  },
  youtube: {
    'youtube.com': {
      paths: ['/watch', '/shorts/[^/]+', '/live/[^/]+', '/embed/[^/]+'],
      matchSubdomains: true,
    },
    'youtu.be': { paths: ['/[^/]+'] },
  },
};

/**
 * Generates platform-specific URL regexes from the PLATFORM_URL_PATTERNS_CONFIG.
 * This approach allows for different path patterns for different domains within the same platform.
 */
const generatePlatformUrlPatterns = (): Record<MentionPlatform, RegExp[]> => {
  const patterns: Partial<Record<MentionPlatform, RegExp[]>> = {};

  (Object.keys(PLATFORM_DOMAINS) as MentionPlatform[]).forEach((platform) => {
    patterns[platform] = [];

    const domains = PLATFORM_DOMAINS[platform];
    const patternsConfigForPlatform = PLATFORM_URL_PATTERNS_CONFIG[platform];

    domains.forEach((domain) => {
      const config = patternsConfigForPlatform[domain];

      if (config) {
        const { paths, matchSubdomains } = config;
        const domainPattern = domain.replace(/\\./g, '\\.');

        const finalDomainPattern = matchSubdomains
          ? `(?:[a-zA-Z-]+\\.)?${domainPattern}`
          : domainPattern;

        const platformPatterns = paths.map(
          (path) => new RegExp(`^https?:\\/\\/(www\\.)?${finalDomainPattern}${path}`, 'i')
        );

        patterns[platform] = patterns[platform]?.concat(platformPatterns);
      }
    });
  });

  return patterns as Record<MentionPlatform, RegExp[]>;
};

const PLATFORM_URL_PATTERNS = generatePlatformUrlPatterns();

/**
 * Cleans a URL by removing query parameters, fragments, and trailing slashes.
 * This prevents issues with UTM parameters, tracking codes, etc.
 */
const cleanUrl = (url: string): string => {
  try {
    const urlObj = new URL(url);
    let path = urlObj.pathname;
    // Remove trailing slash if the path is not '/'
    if (path.length > 1 && path.endsWith('/')) {
      path = path.slice(0, -1);
    }
    return urlObj.origin + path;
  } catch {
    // If URL parsing fails, return original
    return url;
  }
};

/**
 * Validates if a URL is a valid post URL for the given platform.
 * It uses regex patterns that match both domain and post-specific paths.
 */
const isValidPostUrl = (url: string, platform: MentionPlatform): boolean => {
  const cleanUrlString = cleanUrl(url);
  // URL validity is implicitly checked by the regex, which looks for `http(s)://`
  return PLATFORM_URL_PATTERNS[platform].some((pattern) => pattern.test(cleanUrlString));
};

/**
 * Filter mentions to ensure URLs contain the expected platform domains AND match post URL patterns
 * This is a robust check that ensures only actual post URLs pass, not general pages or subdomains
 */
export const filterMentionsByDomain = <T extends { url: string }>(
  mentions: T[],
  platform: MentionPlatform,
  context: string = 'Unknown'
): T[] => {
  if (mentions.length === 0) {
    return mentions;
  }

  const filteredMentions: T[] = [];
  const filteredOut: T[] = [];

  // Process mentions and cache validation results
  mentions.forEach((mention) => {
    const isValid = isValidPostUrl(mention.url, platform);
    if (isValid) {
      filteredMentions.push(mention);
    } else {
      filteredOut.push(mention);
    }
  });

  const filteredCount = filteredOut.length;
  if (filteredCount > 0) {
    console.warn(
      `${context}: Filtered ${filteredCount} results that did not match ${platform} post URL patterns`,
      {
        platform,
        originalCount: mentions.length,
        filteredCount: filteredMentions.length,
        examples: filteredOut.slice(0, 3).map((m) => m.url),
      }
    );
  }

  return filteredMentions;
};
