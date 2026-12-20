import { FixedTimeframe } from '../Analytics.types/Timeframe';

export const generateTimeStamp = (interval: FixedTimeframe, date: string) => {
  switch (interval) {
    case '1h':
      return new Date(date).toLocaleTimeString('en-us', {
        hour: 'numeric',
        minute: 'numeric',
      });

    case '24h':
      return new Date(date)
        .toLocaleDateString('en-us', {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
        })
        .replace(',', ' ');

    case '90d':
    case 'all':
      return new Date(date).toLocaleDateString('en-us', {
        month: 'short',
        year: 'numeric',
      });

    default:
      return new Date(date).toLocaleDateString('en-us', {
        month: 'short',
        day: 'numeric',
      });
  }
};
