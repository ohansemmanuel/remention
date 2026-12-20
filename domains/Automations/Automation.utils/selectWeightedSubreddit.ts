type SubredditRatio = {
  name: string;
  ratio: number;
};

/**
 * Selects a subreddit using weighted random selection based on ratios.
 *
 * @param subredditRatios - Array of subreddits with their associated ratios
 * @param randomGenerator - Optional random number generator function (defaults to Math.random)
 * @returns The selected subreddit name in lowercase, or null if invalid input
 *
 * @example
 * const ratios = [
 *   { name: 'Advice', ratio: 50 },
 *   { name: 'NoStupidQuestions', ratio: 30 },
 *   { name: 'TodayILearned', ratio: 20 }
 * ];
 * const selected = selectWeightedSubreddit(ratios);
 * // Returns 'advice', 'nostupidquestions', or 'todayilearned' based on weights
 */
export const selectWeightedSubreddit = (
  subredditRatios: SubredditRatio[],
  randomGenerator: () => number = Math.random
): string | null => {
  // Validate input
  if (!Array.isArray(subredditRatios) || subredditRatios.length === 0) {
    return null;
  }

  // Calculate total ratio
  const totalRatio = subredditRatios.reduce((sum, r) => sum + (r.ratio || 0), 0);

  // Return null if no valid ratios
  if (totalRatio <= 0) {
    return null;
  }

  // Generate random number within the total ratio range
  const pick = randomGenerator() * totalRatio;

  // Find the selected subreddit using cumulative distribution
  let cumulative = 0;
  for (const { name, ratio } of subredditRatios) {
    cumulative += ratio;
    if (pick <= cumulative) {
      return name.toLowerCase();
    }
  }

  // Fallback to last subreddit (shouldn't happen with valid input)
  return subredditRatios[subredditRatios.length - 1].name.toLowerCase();
};
