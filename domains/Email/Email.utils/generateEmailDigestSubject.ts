import { EmailDigestMentionStats } from '@app/domains/EmailDigest/EmailDigest.types/EmailDigestStats';

interface GenerateEmailDigestSubjectInput {
  mentionStats: EmailDigestMentionStats;
  frequency: 'daily' | 'weekly';
  workspaceName: string;
}

/**
 * Generate a compelling email subject line for digest emails
 * Optimized for maximum open rates and conversions
 * Uses urgency, specificity, and value-driven language
 */
export function generateEmailDigestSubject(input: GenerateEmailDigestSubjectInput): string {
  const { mentionStats, frequency, workspaceName } = input;

  const periodLabel = frequency === 'daily' ? 'today' : 'this week';

  if (mentionStats.high > 0) {
    // High-intent = hot leads = money opportunity
    // Use urgency + FOMO + clear benefit
    // Marketing best practices: numbers + action words + urgency
    const conversationWord = mentionStats.high === 1 ? 'conversation' : 'conversations';
    return `⚡ ${mentionStats.high} high-intent ${conversationWord} waiting for your response`;
  }

  if (mentionStats.total > 0) {
    // Create FOMO - emphasize opportunity cost of not engaging
    // Marketing best practice: numbers + timing + action implication
    const conversationWord = mentionStats.total === 1 ? 'conversation' : 'conversations';
    return `${mentionStats.total} new ${conversationWord} about your solution ${periodLabel}`;
  }

  // Fallback (shouldn't happen as we check shouldSend earlier)
  // Still make it benefit-focused rather than feature-focused
  return `Your market insights are ready — ${workspaceName}`;
}
