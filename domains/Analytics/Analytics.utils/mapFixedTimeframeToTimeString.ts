import { subDays, subHours } from 'date-fns';
import { assertNever } from '@app/utils/assertNever';

import { FixedTimeframe } from '../Analytics.types/Timeframe';
import { formatTinyBirdDateTime } from '@app/utils/formatTinyBirdDateTime';

type ResponseDetails = {
  start: string;
  end: string;
  granularity: 'minute' | 'hour' | 'day' | 'month';
};

export const mapFixedTimeframeToTimeString = (
  timeframe: FixedTimeframe,
  options: {
    formatTinybirdDateTime?: boolean;
  } = {
    formatTinybirdDateTime: false,
  }
): ResponseDetails => {
  const formatDateTime = (date: string) =>
    options.formatTinybirdDateTime ? formatTinyBirdDateTime(date) : date;

  switch (timeframe) {
    case '1h':
      return {
        start: formatDateTime(subHours(new Date(), 1).toISOString()),
        end: formatDateTime(new Date().toISOString()),
        granularity: 'minute',
      };
    case '24h':
      return {
        start: formatDateTime(subDays(new Date(), 1).toISOString()),
        end: formatDateTime(new Date().toISOString()),
        granularity: 'hour',
      };
    case '7d':
      return {
        start: formatDateTime(subDays(new Date(), 7).toISOString()),
        end: formatDateTime(new Date().toISOString()),
        granularity: 'day',
      };
    case '30d':
      return {
        start: formatDateTime(subDays(new Date(), 30).toISOString()),
        end: formatDateTime(new Date().toISOString()),
        granularity: 'day',
      };
    case '90d':
      return {
        start: formatDateTime(subDays(new Date(), 90).toISOString()),
        end: formatDateTime(new Date().toISOString()),
        granularity: 'month',
      };
    case 'all': {
      /**
       * The analytics BE was setup on ...
       */

      return {
        start: formatDateTime(new Date('2024-12-01').toISOString()),
        end: formatDateTime(new Date().toISOString()),
        granularity: 'month',
      };
    }

    default:
      return assertNever(timeframe);
  }
};
