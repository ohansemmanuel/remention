export type FixedTimeframe = '1h' | '24h' | '7d' | '30d' | '90d' | 'all';

export type Timeframe =
  | {
      type: 'fixed';
      value: FixedTimeframe;
    }
  | {
      type: 'custom';
      value: {
        start: string;
        end: string;
      };
    };
