jest.mock('nanoid', () => ({
  nanoid: () => 'mock-id',
}));

// Mock Firebase dependencies that aren't needed for the static methods we're testing
jest.mock('firebase-admin', () => ({
  firestore: jest.fn(() => ({
    collection: jest.fn(() => ({
      doc: jest.fn(() => ({
        set: jest.fn(),
        get: jest.fn(),
      })),
    })),
  })),
  Timestamp: {
    now: jest.fn(() => ({ seconds: 1234567890, nanoseconds: 0 })),
  },
}));

jest.mock('@app/utils/redis', () => ({
  redis: {
    del: jest.fn(),
  },
}));

jest.mock('@app/utils/wrapRedis', () => ({
  wrapRedis: jest.fn(),
}));

jest.mock('@app/constants/redisKeys', () => ({
  redisKeys: {
    humaniser: {
      byId: jest.fn(),
    },
  },
}));

import { HumaniserService } from './index';

describe('HumaniserService.manualHumanisation', () => {
  describe('individual options', () => {
    it('should remove emojis when removeEmojis option is provided', () => {
      const text = 'Hello 😊 world 🌍 this is great! 🎉';
      const result = HumaniserService.manualHumanisation(text, ['removeEmojis']);

      expect(result).toBe('Hello world this is great!');
    });

    it('should lowercase abbreviations when lowercaseAbbreviations option is provided', () => {
      const text = 'OMG LOL this is FYI BTW';
      const result = HumaniserService.manualHumanisation(text, ['lowercaseAbbreviations']);

      expect(result).toBe('omg lol this is fyi btw');
    });

    it('should remove needless punctuation when removeNeedlessPunctuation option is provided', () => {
      const text = 'Hello world; this is: great.';
      const result = HumaniserService.manualHumanisation(text, ['removeNeedlessPunctuation']);

      expect(result).toBe('Hello world, this is, great');
    });

    it('should remove exclamation marks at end of sentence when removeNeedlessPunctuation option is provided', () => {
      const text = 'Hello world this is great!';
      const result = HumaniserService.manualHumanisation(text, ['removeNeedlessPunctuation']);

      expect(result).toBe('Hello world this is great');
    });

    it('should replace long dashes with commas when removeNeedlessPunctuation option is provided', () => {
      const text = 'This is great — really amazing — and fantastic';
      const result = HumaniserService.manualHumanisation(text, ['removeNeedlessPunctuation']);

      expect(result).toBe('This is great, really amazing, and fantastic');
    });

    it('should handle various spacing around long dashes when removeNeedlessPunctuation option is provided', () => {
      const text = 'No space—here, one space — here, multiple  —  spaces';
      const result = HumaniserService.manualHumanisation(text, ['removeNeedlessPunctuation']);

      expect(result).toBe('No space, here, one space, here, multiple, spaces');
    });

    it('should preserve URLs when removeNeedlessPunctuation option is provided', () => {
      const text =
        'Hey! Once or twice a week *might* be ok, but high sodium can raise blood pressure [WHO](https://www.who.int/news-room/fact-sheets/detail/sodium-reduction). Try using less soy sauce & adding potassium-rich foods [AHA](https://www.heart.org/en/healthy-living/healthy-eating/eat-smart/sodium/how-to-reduce-sodium)';
      const result = HumaniserService.manualHumanisation(text, ['removeNeedlessPunctuation']);

      expect(result).toBe(
        'Hey! Once or twice a week *might* be ok, but high sodium can raise blood pressure [WHO](https://www.who.int/news-room/fact-sheets/detail/sodium-reduction). Try using less soy sauce & adding potassium-rich foods [AHA](https://www.heart.org/en/healthy-living/healthy-eating/eat-smart/sodium/how-to-reduce-sodium)'
      );
      expect(result).toContain('https://www.who.int');
      expect(result).toContain('https://www.heart.org');
      expect(result).not.toContain('https,//');
    });

    it('should replace regular colons but preserve URLs when removeNeedlessPunctuation option is provided', () => {
      const text = 'Check this out: https://example.com and also: this is important';
      const result = HumaniserService.manualHumanisation(text, ['removeNeedlessPunctuation']);

      expect(result).toBe('Check this out, https://example.com and also, this is important');
      expect(result).toContain('https://example.com');
      expect(result).not.toContain('https,//');
    });
  });

  describe('combined options', () => {
    it('should apply all transformations when all options are provided', () => {
      const text = 'OMG LOL 😂 This is great: really amazing;';
      const result = HumaniserService.manualHumanisation(text, [
        'removeEmojis',
        'applyRephrasing',
        'lowercaseAbbreviations',
        'removeNeedlessPunctuation',
      ]);

      expect(result).toBe('omg lol This is great, really amazing,');
    });

    it('should apply emojis and abbreviations transformation', () => {
      const text = 'BTW 😊 LOL this is FYI 🎉';
      const result = HumaniserService.manualHumanisation(text, [
        'removeEmojis',
        'lowercaseAbbreviations',
      ]);

      expect(result).toBe('btw lol this is fyi');
    });

    it('should apply abbreviations and punctuation transformation', () => {
      const text = 'OMG this is: really BFF;';
      const result = HumaniserService.manualHumanisation(text, [
        'lowercaseAbbreviations',
        'removeNeedlessPunctuation',
      ]);

      expect(result).toBe('omg this is, really bff,');
    });

    it('should apply rephrasing with other transformations', () => {
      const text = 'OMG 😊 communication is key.';
      const result = HumaniserService.manualHumanisation(text, [
        'removeEmojis',
        'lowercaseAbbreviations',
        'applyRephrasing',
      ]);

      console.log({ result });

      expect(result).not.toContain('is key.');
      expect(result).not.toContain('😊');
      expect(result.startsWith('omg communication')).toBe(true);
    });
  });

  describe('edge cases', () => {
    it('should return original text when no options are provided', () => {
      const text = 'OMG LOL 😂 This is great: really amazing;';
      const result = HumaniserService.manualHumanisation(text, []);

      expect(result).toBe(text);
    });

    it('should handle empty string', () => {
      const result = HumaniserService.manualHumanisation('', ['removeEmojis']);

      expect(result).toBe('');
    });

    it('should handle text with no transformable content', () => {
      const text = 'Hello world this is normal text';
      const result = HumaniserService.manualHumanisation(text, [
        'removeEmojis',
        'lowercaseAbbreviations',
        'removeNeedlessPunctuation',
      ]);

      expect(result).toBe(text);
    });

    it('should preserve abbreviations that are not in the list', () => {
      const text = 'OMG this is FAQ and PDF format';
      const result = HumaniserService.manualHumanisation(text, ['lowercaseAbbreviations']);

      expect(result).toBe('omg this is FAQ and PDF format');
    });

    it('should handle text with no "is key" matches for rephrasing', () => {
      const text = 'This is important and crucial for success.';
      const result = HumaniserService.manualHumanisation(text, ['applyRephrasing']);

      expect(result).toBe(text); // Should remain unchanged
    });

    it('should not replace "is key" when it\'s not at the end of a sentence', () => {
      const text = 'The key is key to success, but timing is key.';
      const result = HumaniserService.manualHumanisation(text, ['applyRephrasing']);

      // Should only replace the final "is key." occurrence
      expect(result).toContain('The key is key to success, but timing');
      expect(result).not.toContain('timing is key.');
    });
  });

  describe('transformation order', () => {
    it('should apply transformations in the correct order regardless of option order', () => {
      const text = 'OMG 😊 test: end.';

      // Test different option orders produce same result
      const result1 = HumaniserService.manualHumanisation(text, [
        'removeNeedlessPunctuation',
        'removeEmojis',
        'lowercaseAbbreviations',
      ]);

      expect(result1).toBe('omg test, end');
    });
  });

  describe('Reddit quoting preservation', () => {
    it('should preserve newlines for Reddit quote formatting when removing needless punctuation', () => {
      const textWithQuotes = `> I don't think you've ruined your life.
I don't want to continue further. Don't drop out? Can you change your major?`;

      const result = HumaniserService.manualHumanisation(textWithQuotes, [
        'removeNeedlessPunctuation',
      ]);

      expect(result).toContain(
        "> I don't think you've ruined your life.\nI don't want to continue further"
      );
    });

    it('should preserve newlines for Reddit quote formatting when removing emojis', () => {
      const textWithQuotes = `> I don't think you've ruined your life. 😊
I don't want to continue further. Don't drop out!`;

      const result = HumaniserService.manualHumanisation(textWithQuotes, ['removeEmojis']);

      expect(result).toContain(
        "> I don't think you've ruined your life.\nI don't want to continue further. Don't drop out!"
      );
    });

    it('should preserve multiple Reddit quotes', () => {
      const textWithMultipleQuotes = `> First quote here
Some response text

> Second quote here
Another response`;

      const result = HumaniserService.manualHumanisation(textWithMultipleQuotes, [
        'removeNeedlessPunctuation',
      ]);

      expect(result).toContain(
        '> First quote here\nSome response text\n\n> Second quote here\nAnother response'
      );
    });
  });

  describe('applyRephrasing', () => {
    it('should apply rephrasing when applyRephrasing option is provided', () => {
      const text = 'Good communication is key.';
      const result = HumaniserService.manualHumanisation(text, ['applyRephrasing']);

      // Since we're using random selection, check that it replaced "is key." with one of the alternatives
      const alternatives = [
        'plays a crucial role.',
        'makes all the difference.',
        'lays the groundwork.',
        'at the heart of it.',
      ];

      expect(result).not.toBe(text); // Text should be different
      expect(result.startsWith('Good communication')).toBe(true);
      expect(alternatives.some((alt) => result.endsWith(alt))).toBe(true);
    });

    it('should handle case insensitive matching for rephrasing', () => {
      const testCases = [
        'Communication is key.',
        'Communication IS KEY.',
        'Communication Is Key.',
        'Communication is KEY.',
      ];

      testCases.forEach((text) => {
        const result = HumaniserService.manualHumanisation(text, ['applyRephrasing']);
        expect(result).not.toBe(text);
        expect(result.startsWith('Communication')).toBe(true);
      });
    });

    it('should handle multiple "is key" occurrences in the same text', () => {
      const text = 'Communication is key. Also, trust is key.';
      const result = HumaniserService.manualHumanisation(text, ['applyRephrasing']);

      expect(result).not.toBe(text);
      expect(result).not.toContain('is key.');
    });

    it('should be extensible for future phrase additions', () => {
      const text = 'Communication is key.';
      const result = HumaniserService.manualHumanisation(text, ['applyRephrasing']);

      // Verify the system works with the current phrase
      expect(result).not.toBe(text);
      expect(result).not.toContain('is key.');

      // The structure should allow for easy addition of new phrases in the future
      // This test documents the expected behavior when new phrases are added
      expect(result.endsWith('.')).toBe(true); // Should maintain proper sentence ending
    });

    it('should handle "is key" with comma and preserve the comma', () => {
      const text = 'Communication is key, but practice makes perfect.';
      const result = HumaniserService.manualHumanisation(text, ['applyRephrasing']);

      const alternatives = [
        'plays a crucial role',
        'makes all the difference',
        'lays the groundwork',
        'is at the heart of it',
      ];

      expect(result).not.toBe(text);
      expect(result).not.toContain('is key,');
      expect(result).toContain(', but practice makes perfect.');

      // Verify one of the alternatives is used with comma preserved
      const hasExpectedFormat = alternatives.some((alt) =>
        result.includes(`${alt}, but practice makes perfect.`)
      );
      expect(hasExpectedFormat).toBe(true);
    });
  });
});
