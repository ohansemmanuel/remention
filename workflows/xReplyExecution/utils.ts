import { Logger } from 'tslog';

const logger = new Logger({ name: 'x-post-execution-utils' });

export function extractTweetIdFromUrl(url: string): string | null {
  try {
    const regex = /(?:twitter\.com|x\.com)\/\w+\/status\/(\d+)/;
    const match = url.match(regex);
    return match ? match[1] : null;
  } catch (error) {
    logger.error('Error extracting tweet ID from URL:', error);
    return null;
  }
}
