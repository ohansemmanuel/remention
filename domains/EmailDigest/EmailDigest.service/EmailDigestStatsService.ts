import { Logger } from 'tslog';
import { getFirestore } from 'firebase-admin/firestore';

import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { AXIOM_MENTIONS_DATASET_NAME, AxiomClient } from '@app/utils/axiom';
import { EmailDigestMentionStats } from '@app/domains/EmailDigest/EmailDigest.types/EmailDigestStats';
import { platforms } from '@app/domains/Mention/Mention.constants/platforms';

initializeFirebaseAdmin();

const logger = new Logger({ name: 'EmailDigestStatsService' });

export class EmailDigestStatsService {
  private static db = getFirestore();

  /**
   * Aggregate mention statistics using Axiom
   */
  private static async aggregateTotalMentionStats(
    workspaceId: WorkspaceId,
    period: 'daily' | 'weekly'
  ): Promise<{ high: number; total: number; low: number; medium: number }> {
    try {
      const duration = period === 'daily' ? '1d' : '7d';

      // Query Axiom for mention stats
      const apl = `
        ["${AXIOM_MENTIONS_DATASET_NAME}"]
        | where event_type == "mention.enriched"
        | where workspace_id == '${workspaceId}'
        | where todatetime(timestamp) >= now() - ${duration}
        | summarize
            total = count(),
            high = countif(rating == "high"),
            medium = countif(rating == "medium"),
            low = countif(rating == "low")
`;

      const results = await AxiomClient.query<{
        total: number;
        high: number;
        medium: number;
        low: number;
      }>(apl);

      if (!results || results.length === 0) {
        logger.info('No mention stats found in Axiom', { workspaceId });

        return {
          total: 0,
          high: 0,
          medium: 0,
          low: 0,
        };
      }

      const { total, high, medium, low } = results[0];

      const stats = {
        total,
        high,
        medium,
        low,
      };

      logger.info('Mention stats aggregated from Axiom', {
        workspaceId,
        results,
        ...stats,
      });

      return stats;
    } catch (error) {
      logger.error('Failed to aggregate mention stats from Axiom', error);
      throw error;
    }
  }

  /**
   * Aggregate mention statistics by platform using Axiom
   */
  private static async aggregateMentionStatsByPlatform(
    workspaceId: WorkspaceId,
    period: 'daily' | 'weekly'
  ): Promise<{ platform: MentionPlatform; count: number }[]> {
    try {
      const duration = period === 'daily' ? '1d' : '7d';

      // Query Axiom for mention stats by platform
      const apl = `
            ["${AXIOM_MENTIONS_DATASET_NAME}"]
            | where event_type == "mention.enriched"
            | where workspace_id == '${workspaceId}'
            | where todatetime(timestamp) >= now() - ${duration}
            | summarize count() by platform
    `;

      const results = await AxiomClient.query<{
        platform: MentionPlatform;
        count_: number;
      }>(apl);

      if (!results || results.length === 0) {
        logger.info('No mention stats by platform found in Axiom', { workspaceId });

        return [];
      }

      logger.info('Mention stats by platform aggregated from Axiom', {
        workspaceId,
        results,
      });

      // Map count_ to count
      return results.map((r) => ({ platform: r.platform, count: r.count_ }));
    } catch (error) {
      logger.error('Failed to aggregate mention stats by platform from Axiom', error);
      throw error;
    }
  }

  /**
   * Aggregate mention statistics by keyword using Axiom
   */
  private static async aggregateMentionStatsByKeyword(
    workspaceId: WorkspaceId,
    period: 'daily' | 'weekly'
  ): Promise<{ keyword: string; count: number }[]> {
    try {
      const duration = period === 'daily' ? '1d' : '7d';

      // Query Axiom for mention stats by keyword
      const apl = `
            ["${AXIOM_MENTIONS_DATASET_NAME}"]
            | where event_type == "mention.enriched"
            | where workspace_id == '${workspaceId}'
            | where todatetime(timestamp) >= now() - ${duration}
            | summarize count() by keyword

    `;

      const results = await AxiomClient.query<{
        keyword: string;
        count_: number;
      }>(apl);

      if (!results || results.length === 0) {
        logger.info('No mention stats by keyword found in Axiom', { workspaceId });

        return [];
      }

      logger.info('Mention stats by keyword aggregated from Axiom', {
        workspaceId,
        results,
      });

      // Map count_ to count
      return results.map((r) => ({ keyword: r.keyword, count: r.count_ }));
    } catch (error) {
      logger.error('Failed to aggregate mention stats by keyword from Axiom', error);
      throw error;
    }
  }

  /**
   * Aggregate mention statistics for previous period using Axiom
   */
  private static async aggregatePreviousTotalMentionStats(
    workspaceId: WorkspaceId,
    period: 'daily' | 'weekly'
  ): Promise<{ high: number; total: number; low: number; medium: number }> {
    try {
      const duration = period === 'daily' ? '1d' : '7d';

      // Query Axiom for mention stats from previous period
      const apl = `
        ["${AXIOM_MENTIONS_DATASET_NAME}"]
        | where event_type == "mention.enriched"
        | where workspace_id == '${workspaceId}'
        | where todatetime(timestamp) >= now() - ${duration} * 2
        | where todatetime(timestamp) <  now() - ${duration}
        | summarize
            total = count(),
            high = countif(rating == "high"),
            medium = countif(rating == "medium"),
            low = countif(rating == "low")
`;

      const results = await AxiomClient.query<{
        total: number;
        high: number;
        medium: number;
        low: number;
      }>(apl);

      if (!results || results.length === 0) {
        logger.info('No mention stats found in Axiom for previous period', { workspaceId });

        return {
          total: 0,
          high: 0,
          medium: 0,
          low: 0,
        };
      }

      const { total, high, medium, low } = results[0];

      const stats = {
        total,
        high,
        medium,
        low,
      };

      logger.info('Mention stats aggregated from Axiom for previous period', {
        workspaceId,
        results,
        ...stats,
      });

      return stats;
    } catch (error) {
      logger.error('Failed to aggregate mention stats from Axiom for previous period', error);
      throw error;
    }
  }

  /**
   * Aggregate mention statistics by platform for previous period using Axiom
   */
  private static async aggregatePreviousMentionStatsByPlatform(
    workspaceId: WorkspaceId,
    period: 'daily' | 'weekly'
  ): Promise<{ platform: MentionPlatform; count: number }[]> {
    try {
      const duration = period === 'daily' ? '1d' : '7d';

      // Query Axiom for mention stats by platform from previous period
      const apl = `
            ["${AXIOM_MENTIONS_DATASET_NAME}"]
            | where event_type == "mention.enriched"
            | where workspace_id == '${workspaceId}'
            | where todatetime(timestamp) >= now() - ${duration} * 2
            | where todatetime(timestamp) <  now() - ${duration}
            | summarize count() by platform
    `;

      const results = await AxiomClient.query<{
        platform: MentionPlatform;
        count_: number;
      }>(apl);

      if (!results || results.length === 0) {
        logger.info('No mention stats by platform found in Axiom for previous period', {
          workspaceId,
        });

        return [];
      }

      logger.info('Mention stats by platform aggregated from Axiom for previous period', {
        workspaceId,
        results,
      });

      // Map count_ to count
      return results.map((r) => ({ platform: r.platform, count: r.count_ }));
    } catch (error) {
      logger.error(
        'Failed to aggregate mention stats by platform from Axiom for previous period',
        error
      );
      throw error;
    }
  }

  /**
   * Aggregate mention statistics by keyword for previous period using Axiom
   */
  private static async aggregatePreviousMentionStatsByKeyword(
    workspaceId: WorkspaceId,
    period: 'daily' | 'weekly'
  ): Promise<{ keyword: string; count: number }[]> {
    try {
      const duration = period === 'daily' ? '1d' : '7d';

      // Query Axiom for mention stats by keyword from previous period
      const apl = `
            ["${AXIOM_MENTIONS_DATASET_NAME}"]
            | where event_type == "mention.enriched"
            | where workspace_id == '${workspaceId}'
            | where todatetime(timestamp) >= now() - ${duration} * 2
            | where todatetime(timestamp) <  now() - ${duration}
            | summarize count() by keyword

    `;

      const results = await AxiomClient.query<{
        keyword: string;
        count_: number;
      }>(apl);

      if (!results || results.length === 0) {
        logger.info('No mention stats by keyword found in Axiom for previous period', {
          workspaceId,
        });

        return [];
      }

      logger.info('Mention stats by keyword aggregated from Axiom for previous period', {
        workspaceId,
        results,
      });

      // Map count_ to count
      return results.map((r) => ({ keyword: r.keyword, count: r.count_ }));
    } catch (error) {
      logger.error(
        'Failed to aggregate mention stats by keyword from Axiom for previous period',
        error
      );
      throw error;
    }
  }

  /**
   * Calculate percentage change between current and previous values
   */
  private static calculatePercentageChange(current: number, previous: number): number {
    if (previous === 0) {
      return current > 0 ? 100 : 0;
    }
    return Math.round(((current - previous) / previous) * 100);
  }

  /**
   * Aggregate all mention statistics for email digest
   */
  public static async aggregateStats(
    workspaceId: WorkspaceId,
    period: 'daily' | 'weekly'
  ): Promise<EmailDigestMentionStats> {
    try {
      logger.info('Aggregating email digest stats', { workspaceId, period });

      // Fetch all stats in parallel
      const [
        currentTotalStats,
        currentPlatformStats,
        currentKeywordStats,
        previousTotalStats,
        previousPlatformStats,
        previousKeywordStats,
      ] = await Promise.all([
        this.aggregateTotalMentionStats(workspaceId, period),
        this.aggregateMentionStatsByPlatform(workspaceId, period),
        this.aggregateMentionStatsByKeyword(workspaceId, period),
        this.aggregatePreviousTotalMentionStats(workspaceId, period),
        this.aggregatePreviousMentionStatsByPlatform(workspaceId, period),
        this.aggregatePreviousMentionStatsByKeyword(workspaceId, period),
      ]);

      // Convert platform stats to record - initialize all platforms to 0
      const byPlatform = platforms.reduce((acc, platform) => {
        acc[platform.type] = 0;
        return acc;
      }, {} as Record<MentionPlatform, number>);

      // Populate with actual counts
      currentPlatformStats.forEach(({ platform, count }) => {
        byPlatform[platform] = count;
      });

      // Convert keyword stats to record
      const byKeywords: Record<string, number> = {};
      currentKeywordStats.forEach(({ keyword, count }) => {
        byKeywords[keyword] = count;
      });

      // Calculate percentage changes for platforms
      const previousPlatformMap = new Map(
        previousPlatformStats.map((stat) => [stat.platform, stat.count])
      );
      const percentageChangeByPlatform = platforms.reduce((acc, platform) => {
        const currentCount = byPlatform[platform.type];
        const previousCount = previousPlatformMap.get(platform.type) || 0;
        acc[platform.type] = this.calculatePercentageChange(currentCount, previousCount);
        return acc;
      }, {} as Record<MentionPlatform, number>);

      // Calculate percentage changes for keywords
      const previousKeywordMap = new Map(
        previousKeywordStats.map((stat) => [stat.keyword, stat.count])
      );
      const percentageChangeByKeywords: Record<string, number> = {};
      Object.entries(byKeywords).forEach(([keyword, count]) => {
        percentageChangeByKeywords[keyword] = this.calculatePercentageChange(
          count,
          previousKeywordMap.get(keyword) || 0
        );
      });

      const stats: EmailDigestMentionStats = {
        total: currentTotalStats.total,
        high: currentTotalStats.high,
        medium: currentTotalStats.medium,
        low: currentTotalStats.low,
        byPlatform,
        byKeywords,
        percentageChange: {
          total: this.calculatePercentageChange(currentTotalStats.total, previousTotalStats.total),
          high: this.calculatePercentageChange(currentTotalStats.high, previousTotalStats.high),
          medium: this.calculatePercentageChange(
            currentTotalStats.medium,
            previousTotalStats.medium
          ),
          low: this.calculatePercentageChange(currentTotalStats.low, previousTotalStats.low),
          byPlatform: percentageChangeByPlatform,
          byKeywords: percentageChangeByKeywords,
        },
      };

      logger.info('Email digest stats aggregated', {
        workspaceId,
        period,
        total: stats.total,
        high: stats.high,
      });

      return stats;
    } catch (error) {
      logger.error('Failed to aggregate email digest stats', error);
      throw error;
    }
  }

  /**
   * Determine if an email digest should be sent based on stats
   * Returns true if there's any activity worth reporting
   */
  public static shouldSendEmailDigest(stats: EmailDigestMentionStats): boolean {
    // Send if there are any mentions at all
    return stats.total > 0;
  }
}
