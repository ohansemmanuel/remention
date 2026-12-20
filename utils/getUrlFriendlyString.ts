import { slugify } from 'transliteration';

/**
 * Converts a string to a URL-friendly slug.
 * Handles both Latin and non-Latin characters (Chinese, Arabic, etc.)
 * using transliteration when needed.
 */
export const getUrlFriendlyString = (str: string): string => {
  // Check if the string contains non-Latin characters
  // This regex matches characters outside the basic Latin range (0-127)
  const hasNonLatinChars = /[^\u0000-\u007F]/.test(str);

  if (hasNonLatinChars) {
    // Use transliteration library's slugify function for non-Latin characters
    // This handles Chinese, Arabic, Cyrillic, and other international characters
    return slugify(str, {
      lowercase: true,
      separator: '-',
      allowedChars: 'a-zA-Z0-9-',
      trim: true,
    });
  }

  // Use original logic for Latin characters (for performance)
  return str
    .replace(/ /g, '-') // convert spaces to '-'
    .toLowerCase() // convert to lowercase
    .replace(/[^a-z0-9-]/g, '') // Remove characters that are not alphanumeric or a '-'
    .replace(/[-]+/g, '-') // Replace multiple '-' e.g., '--- with a single '-'
    .replace(/^-+|-+$/g, ''); // Remove leading and trailing '-'
};
