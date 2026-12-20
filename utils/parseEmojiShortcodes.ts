const uEmojiParser = require('universal-emoji-parser');

/**
 * Custom emoji mapping for non-standard shortcodes that aren't in universal-emoji-parser
 * These are domain-specific emojis that make sense in the context of Reddit tags and social media
 */
const CUSTOM_EMOJI_MAP: Record<string, string> = {
  // Reddit/social media specific
  humor: '😄',
  stereotypes: '🏷️',
  discussion: '💬',
  politics: '🏛️',
  tech: '💻',
  science: '🔬',
  gaming: '🎮',
  photography: '📸',
  movies: '🎬',
  books: '📚',
  travel: '✈️',
  fitness: '💪',
  health: '🏥',
  education: '🎓',
  diy: '🔧',
  lifestyle: '🌟',
  fashion: '👗',
  beauty: '💄',
  pets: '🐾',
  nature: '🌿',
  space: '🌌',
  history: '📜',
  finance: '💹',
  crypto: '₿',
};

/**
 * Parses a string and replaces emoji shortcodes (e.g., :humor:) with their corresponding emoji characters
 *
 * @param text - The text containing potential emoji shortcodes
 * @returns The text with emoji shortcodes replaced by actual emojis
 *
 * @example
 * parseEmojiShortcodes(':humor: This is funny!') // Returns '😄 This is funny!'
 * parseEmojiShortcodes(':fire: Hot topic :thumbsup:') // Returns '🔥 Hot topic 👍'
 * parseEmojiShortcodes('No emojis here') // Returns 'No emojis here'
 */
export const parseEmojiShortcodes = (text: string): string => {
  if (!text) return text;

  // First, use universal-emoji-parser for standard emoji shortcodes
  let processedText = uEmojiParser.parseToUnicode(text);

  // Then, apply custom mappings for non-standard shortcodes
  const customEmojiRegex = /:([a-zA-Z0-9_+-]+):/g;
  processedText = processedText.replace(customEmojiRegex, (match: string, emojiName: string) => {
    const normalizedEmojiName = emojiName.toLowerCase();
    return CUSTOM_EMOJI_MAP[normalizedEmojiName] || match;
  });

  return processedText;
};

/**
 * Checks if a string contains any emoji shortcodes
 *
 * @param text - The text to check
 * @returns True if the text contains emoji shortcodes, false otherwise
 */
export const hasEmojiShortcodes = (text: string): boolean => {
  if (!text) return false;

  // Check if parsing the text would result in any changes (emoji conversions)
  const originalText = text;
  const parsedText = parseEmojiShortcodes(text);
  return originalText !== parsedText;
};

/**
 * Extracts all emoji shortcodes from a string
 *
 * @param text - The text to extract shortcodes from
 * @returns An array of shortcode strings (without the colons)
 */
export const extractEmojiShortcodes = (text: string): string[] => {
  if (!text) return [];

  // Use a simple regex to extract shortcodes since universal-emoji-parser doesn't expose this functionality
  const emojiShortcodeRegex = /:([a-zA-Z0-9_+-]+):/g;
  const matches = [];
  let match;

  while ((match = emojiShortcodeRegex.exec(text)) !== null) {
    matches.push(match[1]);
  }

  return matches;
};
