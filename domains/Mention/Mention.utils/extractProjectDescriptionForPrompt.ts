/**
 * Extracts a project description optimized for AI prompts.
 *
 * Rules:
 * - Returns the first paragraph if it's >= 300 and <= 500 characters
 * - If first paragraph > 500 characters, truncates to 500 with "..." (handles case where newlines aren't preserved)
 * - If first paragraph < 300 characters, returns first 300 characters of full description
 * - Adds "..." if text was truncated
 *
 * @param description - The full project description (may be null)
 * @returns Extracted description suitable for prompts
 */
export const extractProjectDescriptionForPrompt = (description: string | null): string => {
  if (!description) {
    return '';
  }

  const trimmedDescription = description.trim();

  if (!trimmedDescription) {
    return '';
  }

  // Extract first paragraph (split by double newlines)
  const firstParagraph = trimmedDescription.split('\n\n')[0].trim();

  // If first paragraph is >= 300 characters, use it (but cap at 500)
  if (firstParagraph.length >= 300) {
    if (firstParagraph.length > 500) {
      /**
       * e.g, string saved to the DB without preserving newlines
       */
      return firstParagraph.substring(0, 500) + '...';
    }
    return firstParagraph;
  }

  // Otherwise, take first 300 characters from full description
  if (trimmedDescription.length <= 300) {
    return trimmedDescription;
  }

  // Truncate to 300 characters and add ellipsis
  return trimmedDescription.substring(0, 300) + '...';
};
