import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { MentionPlatform, MentionRelevance } from '@app/domains/Mention/Mention.types/Mention';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { CreditOperationType } from '@app/domains/Credits/Credits.types/CreditTypes';

/**
 * Base event type for all Axiom events
 */
export interface BaseAxiomEvent {
  event_type: string;
  workspace_id: WorkspaceId;
  user_id?: UserId;
  project_id?: ProjectId;
  timestamp: string;
}

// ============================================================================
// MENTION EVENTS
// ============================================================================

export interface MentionEnrichedEvent extends BaseAxiomEvent {
  event_type: 'mention.enriched';
  keyword_id: KeywordId;
  keyword: string;
  platform: MentionPlatform;
  rating: MentionRelevance['rating'];
  mention_id: string;
  project_id: ProjectId;
}

// ============================================================================
// CREDIT EVENTS
// ============================================================================

/**
 * Fired when a workspace runs out of credits
 */
export interface CreditExhaustedEvent extends BaseAxiomEvent {
  event_type: 'credits.exhausted';

  // Plan context
  plan_type: 'starter' | 'pro' | 'max' | 'business';
  subscription_type: 'PAID_TIER' | 'NO_CC_TRIAL';
  is_ltd: boolean;
  ltd_tier: string | null;
  included_credits_limit: number;

  // Usage at exhaustion
  total_credits_used: number;
  mention_credits_used: number;
  reply_credits_used: number;
  automation_credits_used: number;
  purchased_credits_remaining: number;
  bonus_credits_remaining: number;

  // Timing
  days_into_billing_period: number;
  billing_period_total_days: number;
  day_of_week: number;

  // What triggered exhaustion
  trigger_operation: CreditOperationType;
  credits_requested: number;
}

/**
 * Fired when credits drop below threshold (10% remaining)
 */
export interface CreditLowEvent extends BaseAxiomEvent {
  event_type: 'credits.low';

  // Plan context
  plan_type: 'starter' | 'pro' | 'max' | 'business';
  subscription_type: 'PAID_TIER' | 'NO_CC_TRIAL';
  is_ltd: boolean;
  ltd_tier: string | null;

  // Included credits (monthly allocation)
  included_credits_limit: number;
  included_credits_remaining: number;
  included_percentage_remaining: number;

  // Total credits (included + purchased + bonus)
  total_credits_remaining: number;

  // Timing
  days_into_billing_period: number;
  billing_period_total_days: number;
}

/**
 * Fired when credits are purchased (top-up)
 */
export interface CreditPurchasedEvent extends BaseAxiomEvent {
  event_type: 'credits.purchased';

  // Purchase details
  bundle_id: string;
  credits_amount: number;
  price_usd: number;

  // Context - was this after exhaustion?
  was_exhausted: boolean;
  days_since_last_exhaustion: number | null;
}

/**
 * Union type of all events
 */
export type AxiomEvent =
  | MentionEnrichedEvent
  | CreditExhaustedEvent
  | CreditLowEvent
  | CreditPurchasedEvent;
