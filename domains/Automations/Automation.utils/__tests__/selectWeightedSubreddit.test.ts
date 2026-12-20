import { selectWeightedSubreddit } from '../selectWeightedSubreddit';

describe('selectWeightedSubreddit', () => {
  describe('Basic functionality', () => {
    it('should select subreddit based on weights with deterministic random', () => {
      const subredditRatios = [
        { name: 'Advice', ratio: 50 },
        { name: 'NoStupidQuestions', ratio: 30 },
        { name: 'TodayILearned', ratio: 20 },
      ];

      // Test first range (0-50): should select 'Advice'
      const mockRandom1 = jest.fn(() => 0.25); // 25% of 100 = 25, falls in first range
      const result1 = selectWeightedSubreddit(subredditRatios, mockRandom1);
      expect(result1).toBe('advice');

      // Test second range (50-80): should select 'NoStupidQuestions'
      const mockRandom2 = jest.fn(() => 0.65); // 65% of 100 = 65, falls in second range
      const result2 = selectWeightedSubreddit(subredditRatios, mockRandom2);
      expect(result2).toBe('nostupidquestions');

      // Test third range (80-100): should select 'TodayILearned'
      const mockRandom3 = jest.fn(() => 0.9); // 90% of 100 = 90, falls in third range
      const result3 = selectWeightedSubreddit(subredditRatios, mockRandom3);
      expect(result3).toBe('todayilearned');
    });

    it('should handle edge values correctly', () => {
      const subredditRatios = [
        { name: 'First', ratio: 30 },
        { name: 'Second', ratio: 70 },
      ];

      // Test exact boundary at 0
      const mockRandom1 = jest.fn(() => 0);
      const result1 = selectWeightedSubreddit(subredditRatios, mockRandom1);
      expect(result1).toBe('first');

      // Test exact boundary at first threshold
      const mockRandom2 = jest.fn(() => 0.3); // Exactly 30% should still be first
      const result2 = selectWeightedSubreddit(subredditRatios, mockRandom2);
      expect(result2).toBe('first');

      // Test just above first threshold
      const mockRandom3 = jest.fn(() => 0.31); // Just above 30% should be second
      const result3 = selectWeightedSubreddit(subredditRatios, mockRandom3);
      expect(result3).toBe('second');

      // Test maximum value (should be close to 1 but not exactly 1)
      const mockRandom4 = jest.fn(() => 0.99);
      const result4 = selectWeightedSubreddit(subredditRatios, mockRandom4);
      expect(result4).toBe('second');
    });
  });

  describe('Statistical distribution validation', () => {
    it('should distribute selections according to weights over many iterations', () => {
      const subredditRatios = [
        { name: 'High', ratio: 60 },
        { name: 'Medium', ratio: 30 },
        { name: 'Low', ratio: 10 },
      ];

      const iterations = 10000;
      const results: Record<string, number> = {};

      // Run many iterations to test statistical distribution
      for (let i = 0; i < iterations; i++) {
        const result = selectWeightedSubreddit(subredditRatios);
        if (result) {
          results[result] = (results[result] || 0) + 1;
        }
      }

      // Convert to percentages
      const highPercentage = (results.high / iterations) * 100;
      const mediumPercentage = (results.medium / iterations) * 100;
      const lowPercentage = (results.low / iterations) * 100;

      // Allow reasonable margin of error for statistical variance (within 3%)
      expect(highPercentage).toBeGreaterThan(57);
      expect(highPercentage).toBeLessThan(63);
      expect(mediumPercentage).toBeGreaterThan(27);
      expect(mediumPercentage).toBeLessThan(33);
      expect(lowPercentage).toBeGreaterThan(7);
      expect(lowPercentage).toBeLessThan(13);

      // Ensure all selections were made
      expect(results.high + results.medium + results.low).toBe(iterations);
    });

    it('should handle uneven ratio distributions', () => {
      const subredditRatios = [
        { name: 'Dominant', ratio: 95 },
        { name: 'Rare', ratio: 5 },
      ];

      const iterations = 1000;
      const results: Record<string, number> = {};

      for (let i = 0; i < iterations; i++) {
        const result = selectWeightedSubreddit(subredditRatios);
        if (result) {
          results[result] = (results[result] || 0) + 1;
        }
      }

      const dominantPercentage = (results.dominant / iterations) * 100;
      const rarePercentage = (results.rare / iterations) * 100;

      // With 95/5 split, expect dominant to be much more frequent
      expect(dominantPercentage).toBeGreaterThan(90);
      expect(rarePercentage).toBeLessThan(10);
      expect(dominantPercentage + rarePercentage).toBeCloseTo(100, 0);
    });
  });

  describe('Edge cases and error handling', () => {
    it('should return null for empty array', () => {
      const result = selectWeightedSubreddit([]);
      expect(result).toBeNull();
    });

    it('should return null for non-array input', () => {
      const result = selectWeightedSubreddit(null as any);
      expect(result).toBeNull();
    });

    it('should return null when all ratios are zero', () => {
      const subredditRatios = [
        { name: 'Zero1', ratio: 0 },
        { name: 'Zero2', ratio: 0 },
      ];
      const result = selectWeightedSubreddit(subredditRatios);
      expect(result).toBeNull();
    });

    it('should return null when all ratios are negative', () => {
      const subredditRatios = [
        { name: 'Negative1', ratio: -10 },
        { name: 'Negative2', ratio: -20 },
      ];
      const result = selectWeightedSubreddit(subredditRatios);
      expect(result).toBeNull();
    });

    it('should handle mixed positive and negative ratios correctly', () => {
      const subredditRatios = [
        { name: 'Positive', ratio: 50 },
        { name: 'Negative', ratio: -10 },
        { name: 'Zero', ratio: 0 },
        { name: 'AnotherPositive', ratio: 30 },
      ];

      // Total positive ratio should be 80 (50 + 30)
      const mockRandom = jest.fn(() => 0.5); // 50% of 80 = 40, should select 'Positive'
      const result = selectWeightedSubreddit(subredditRatios, mockRandom);
      expect(result).toBe('positive');
    });

    it('should handle single subreddit correctly', () => {
      const subredditRatios = [{ name: 'OnlyOne', ratio: 100 }];

      const result = selectWeightedSubreddit(subredditRatios);
      expect(result).toBe('onlyone');
    });

    it('should convert names to lowercase', () => {
      const subredditRatios = [
        { name: 'MixedCaseSubreddit', ratio: 50 },
        { name: 'UPPERCASE', ratio: 50 },
      ];

      const mockRandom = jest.fn(() => 0.25);
      const result = selectWeightedSubreddit(subredditRatios, mockRandom);
      expect(result).toBe('mixedcasesubreddit');
    });

    it('should handle ratios that do not sum to 100', () => {
      const subredditRatios = [
        { name: 'First', ratio: 20 },
        { name: 'Second', ratio: 15 },
        { name: 'Third', ratio: 25 },
      ];
      // Total is 60, not 100
      // Cumulative: First=20, Second=35, Third=60

      const mockRandom = jest.fn(() => 0.5); // 50% of 60 = 30, should select 'Second' (20-35 range)
      const result = selectWeightedSubreddit(subredditRatios, mockRandom);
      expect(result).toBe('second');
    });
  });

  describe('Deterministic behavior', () => {
    it('should produce consistent results with the same random seed', () => {
      const subredditRatios = [
        { name: 'A', ratio: 25 },
        { name: 'B', ratio: 25 },
        { name: 'C', ratio: 25 },
        { name: 'D', ratio: 25 },
      ];

      const mockRandom = jest.fn(() => 0.375); // 37.5% should consistently select 'B'

      const result1 = selectWeightedSubreddit(subredditRatios, mockRandom);
      const result2 = selectWeightedSubreddit(subredditRatios, mockRandom);
      const result3 = selectWeightedSubreddit(subredditRatios, mockRandom);

      expect(result1).toBe('b');
      expect(result2).toBe('b');
      expect(result3).toBe('b');
      expect(mockRandom).toHaveBeenCalledTimes(3);
    });
  });
});
