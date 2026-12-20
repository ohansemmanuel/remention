import { MentionRelevance } from '../Mention.types/Mention';

type Rating = MentionRelevance['rating'];

/**
 * Whether a mention's rating matches a selection (a single rating or a list of ratings).
 * An empty selection matches nothing.
 */
export const isRelevanceMatch = (
  mentionRating: Rating,
  selection: Rating | Rating[] | null | undefined
): boolean => {
  if (!selection) {
    return false;
  }

  if (typeof selection === 'string') {
    return mentionRating === selection;
  }

  return selection.includes(mentionRating);
};
