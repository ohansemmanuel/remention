import { EnrichmentResult, EnrichmentStats } from '../types/workflow.types';

/**
 * Helper to calculate enrichment stats
 */
export const calculateEnrichmentStats = (results: EnrichmentResult[]): EnrichmentStats => {
  const successful = results.filter((r) => r.success).length;
  const total = results.length;
  const failed = total - successful;

  return {
    total,
    failed,
    successful,
    successRate: total > 0 ? `${((successful / total) * 100).toFixed(1)}%` : '0.0%',
  };
};
