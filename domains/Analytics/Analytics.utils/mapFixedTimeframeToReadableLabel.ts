import { assertNever } from '@app/utils/assertNever';

import { FixedTimeframe } from '../Analytics.types/Timeframe';

export const mapFixedTimeframeToReadableLabel = (timeframe: FixedTimeframe) => {
  switch (timeframe) {
    case '1h':
      return 'Last hour';
    case '24h':
      return 'Last 24 hours';
    case '7d':
      return 'Last 7 days';
    case '30d':
      return 'Last 30 days';
    case '90d':
      return 'Last 90 days';
    case 'all':
      return 'All time';
    default:
      return assertNever(timeframe);
  }
};
