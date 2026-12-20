import axios from 'axios';
import { getAuth } from 'firebase/auth';
import { QUERY_KEYS } from '@app/constants/queryKeys';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { FixedTimeframe } from '@app/domains/Analytics/Analytics.types/Timeframe';

type GetTimeseriesParams = {
  timeframe: FixedTimeframe;
  projectId?: string;
  workspaceId?: string;
  platform?: MentionPlatform;
};

export type TimeseriesDataPoint = {
  start: string;
  replies: number;
  unique_posts: number;
  unique_users: number;
  platforms: MentionPlatform[];
  keywords_matched: string[];
};

export const getTimeseries = async (params: GetTimeseriesParams) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.get<{ type: 'success'; data: TimeseriesDataPoint[] }>(
    '/api/tbp/replies_timeseries',
    {
      params,
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    }
  );
  return response.data;
};

export const getTimeseriesQueryKey = (params: GetTimeseriesParams) =>
  [QUERY_KEYS.REPLIES_TIMESERIES, params] as const;
