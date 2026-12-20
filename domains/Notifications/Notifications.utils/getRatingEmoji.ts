import { MentionRelevance } from '@app/domains/Mention/Mention.types/Mention';

export const getRatingEmoji = (rating: MentionRelevance['rating']) => {
  switch (rating.toLowerCase()) {
    case 'low':
      return '🔴';
    case 'medium':
      return '🟡';
    case 'high':
      return '🟢';
    default:
      return '⭐️';
  }
};
