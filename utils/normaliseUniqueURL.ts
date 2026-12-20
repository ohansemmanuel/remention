/**
 * Normalizes a URL to create a consistent unique identifier by:
 * 1. Converting to lowercase
 * 2. Trimming whitespace
 * 3. Removing trailing slashes
 * 4. Removing protocol (http/https)
 * 5. Removing www prefix
 */
export const normaliseUniqueURL = (url: string): string => {
  let normalizedURL = url.toLowerCase().trim();

  // Remove protocol (http:// or https://)
  normalizedURL = normalizedURL.replace(/^https?:\/\//, '');

  // Remove www.
  normalizedURL = normalizedURL.replace(/^www\./, '');

  // Remove trailing slashes
  normalizedURL = normalizedURL.replace(/\/+$/, '');

  return normalizedURL;
};
