import {
  parseEmojiShortcodes,
  hasEmojiShortcodes,
  extractEmojiShortcodes,
} from '../parseEmojiShortcodes';

describe('parseEmojiShortcodes', () => {
  it('should convert custom emoji shortcode to emoji', () => {
    const result = parseEmojiShortcodes(':humor:');
    expect(result).toBe('😄');
  });

  it('should convert custom emoji shortcode within text', () => {
    const result = parseEmojiShortcodes(':humor: Stereotypes/Humor');
    expect(result).toBe('😄 Stereotypes/Humor');
  });

  it('should convert standard emoji shortcodes using universal-emoji-parser', () => {
    const result = parseEmojiShortcodes(':fire: This is :heart: awesome!');
    expect(result).toBe('🔥 This is ❤️ awesome!');
  });

  it('should convert mix of standard and custom shortcodes', () => {
    const result = parseEmojiShortcodes(':fire: This is :humor: and :heart:');
    expect(result).toBe('🔥 This is 😄 and ❤️');
  });

  it('should handle case-insensitive custom shortcodes', () => {
    const result = parseEmojiShortcodes(':HUMOR: and :HuMoR:');
    expect(result).toBe('😄 and 😄');
  });

  it('should leave unknown shortcodes unchanged', () => {
    const result = parseEmojiShortcodes(':unknown: shortcode');
    expect(result).toBe(':unknown: shortcode');
  });

  it('should handle empty or null input', () => {
    expect(parseEmojiShortcodes('')).toBe('');
    expect(parseEmojiShortcodes(null as any)).toBe(null);
    expect(parseEmojiShortcodes(undefined as any)).toBe(undefined);
  });

  it('should handle text without shortcodes', () => {
    const result = parseEmojiShortcodes('Regular text without emojis');
    expect(result).toBe('Regular text without emojis');
  });

  it('should handle Reddit-style tags', () => {
    const result = parseEmojiShortcodes(':stereotypes: General Discussion');
    expect(result).toBe('🏷️ General Discussion');
  });

  it('should handle standard emoji shortcodes', () => {
    const result = parseEmojiShortcodes(':smile: and :joy:');
    expect(result).toBe('🙂 and 😄');
  });
});

describe('hasEmojiShortcodes', () => {
  it('should return true for text with shortcodes', () => {
    expect(hasEmojiShortcodes(':humor: test')).toBe(true);
    expect(hasEmojiShortcodes('test :fire: test')).toBe(true);
  });

  it('should return false for text without shortcodes', () => {
    expect(hasEmojiShortcodes('regular text')).toBe(false);
    expect(hasEmojiShortcodes('')).toBe(false);
    expect(hasEmojiShortcodes(null as any)).toBe(false);
  });
});

describe('extractEmojiShortcodes', () => {
  it('should extract shortcodes from text', () => {
    const result = extractEmojiShortcodes(':humor: This is :fire: content');
    expect(result).toEqual(['humor', 'fire']);
  });

  it('should return empty array for text without shortcodes', () => {
    const result = extractEmojiShortcodes('regular text');
    expect(result).toEqual([]);
  });

  it('should handle duplicate shortcodes', () => {
    const result = extractEmojiShortcodes(':humor: and :humor: again');
    expect(result).toEqual(['humor', 'humor']);
  });
});
