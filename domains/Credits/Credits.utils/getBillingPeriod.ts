import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { WorkspaceSubscription } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';

/**
 * Format a date as DD-MM-YYYY for billing period keys
 */
function formatBillingPeriodKey(date: Date): string {
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const year = date.getUTCFullYear();
  return `${day}-${month}-${year}`;
}

/**
 * Get the billing anchor day from a subscription or workspace creation date
 *
 * For PAID_TIER: Uses renewsAt date from LemonSqueezy
 * For PAID_TIER + LTD: Uses workspace creation date
 * For NO_CC_TRIAL: Uses workspace creation date
 *
 * @returns The day of month (1-31) that billing cycles anchor to
 */
export function getBillingAnchorDay(
  subscription: WorkspaceSubscription,
  workspaceCreatedAt: number
): number {
  if (subscription.type === 'NO_CC_TRIAL') {
    // Trial users: anchor to workspace creation date
    return new Date(workspaceCreatedAt).getUTCDate();
  }

  if (subscription.type === 'PAID_TIER') {
    // LTD users: anchor to workspace creation date
    if (subscription.ltd) {
      return new Date(workspaceCreatedAt).getUTCDate();
    }

    // Regular paid users: anchor to renewsAt from LemonSqueezy
    // renewsAt can be empty string for certain edge cases (e.g., just created)
    if (subscription.renewsAt) {
      return new Date(subscription.renewsAt).getUTCDate();
    }

    // Fallback: use workspace creation date if renewsAt is not set
    return new Date(workspaceCreatedAt).getUTCDate();
  }

  // Fallback for unknown subscription types
  return new Date(workspaceCreatedAt).getUTCDate();
}

/**
 * Calculate the start date of the current billing period
 *
 * Uses "same day or last day of month" approach (matches LemonSqueezy):
 * - Uses the anchor day when possible
 * - Falls back to last day of month when anchor day doesn't exist
 * - Each month is calculated independently (no permanent drift)
 *
 * Example with anchor day 31:
 * - Jan → 31, Feb → 28, Mar → 31, Apr → 30, May → 31...
 *
 * @param anchorDay - The original billing day (1-31)
 * @param referenceDate - The date to calculate the period for (defaults to now)
 * @returns The start date of the current billing period
 */
export function calculateBillingPeriodStart(
  anchorDay: number,
  referenceDate: Date = new Date()
): Date {
  const year = referenceDate.getUTCFullYear();
  const month = referenceDate.getUTCMonth();
  const currentDay = referenceDate.getUTCDate();

  // Get actual days in current month
  const daysInCurrentMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  // Effective anchor day (drift down if month is shorter)
  const effectiveDay = Math.min(anchorDay, daysInCurrentMonth);

  if (currentDay >= effectiveDay) {
    // We're past the billing day this month, period started this month
    return new Date(Date.UTC(year, month, effectiveDay));
  }
  // We're before billing day, period started last month
  const lastMonth = month === 0 ? 11 : month - 1;
  const lastMonthYear = month === 0 ? year - 1 : year;

  // Get days in last month for drift calculation
  const daysInLastMonth = new Date(Date.UTC(lastMonthYear, lastMonth + 1, 0)).getUTCDate();
  const lastMonthEffectiveDay = Math.min(anchorDay, daysInLastMonth);

  return new Date(Date.UTC(lastMonthYear, lastMonth, lastMonthEffectiveDay));
}

/**
 * Get the current billing period key for a workspace
 *
 * This is the main function to use for determining which billing period
 * a workspace is currently in. The returned string is used as the document
 * key in Firestore for tracking billing period usage.
 *
 * @param workspace - The workspace to get the billing period for
 * @returns A string in format DD-MM-YYYY representing the billing period start
 *
 * @example
 * // User subscribed on Jan 15, current date is Jan 20
 * // Returns: "15-01-2026"
 *
 * @example
 * // User subscribed on Jan 31, current date is Feb 15
 * // Returns: "31-01-2026" (still in Jan billing period, before Feb 28)
 *
 * @example
 * // User subscribed on Jan 31, current date is Mar 10
 * // Returns: "28-02-2026" (Feb billing period - uses 28 since Feb only has 28 days)
 */
export function getCurrentBillingPeriod(workspace: Workspace): string {
  const anchorDay = getBillingAnchorDay(workspace.subscription, workspace.createdAt);
  const periodStart = calculateBillingPeriodStart(anchorDay);
  return formatBillingPeriodKey(periodStart);
}

/**
 * Get billing period for a specific date (useful for historical queries)
 *
 * @param workspace - The workspace
 * @param date - The date to get the billing period for
 * @returns A string in format DD-MM-YYYY representing the billing period start
 */
export function getBillingPeriodForDate(workspace: Workspace, date: Date): string {
  const anchorDay = getBillingAnchorDay(workspace.subscription, workspace.createdAt);
  const periodStart = calculateBillingPeriodStart(anchorDay, date);
  return formatBillingPeriodKey(periodStart);
}
