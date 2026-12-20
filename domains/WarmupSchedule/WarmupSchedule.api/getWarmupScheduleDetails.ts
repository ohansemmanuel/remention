import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { SupportedDirectPostingSocialIntegration } from '@app/domains/Social/Social.types/SocialProvider';

import { WarmupSchedule } from '../WarmupSchedule.types/WarmupSchedule';

type TodaysQuota = {
  status: 'not_started' | 'available' | 'exhausted';
  remaining: number;
  total: number;
  used: number;
};

type WarmupScheduleWithExtras = WarmupSchedule & {
  postSchedule: number[];
  todaysQuota: TodaysQuota;
};

export const getWarmupScheduleDetails = async ({
  platformUserId,
  platform,
}: {
  platformUserId: string;
  platform: SupportedDirectPostingSocialIntegration;
}): Promise<WarmupScheduleWithExtras | null> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.get<{
    data: WarmupScheduleWithExtras;
  }>('/api/warmup-schedule', {
    params: { platformUserId, platform },
    headers: { Authorization: `Bearer ${token}` },
  });

  return response.data.data;
};

export const getAllWarmupScheduleDetails = async ({
  platformUserId,
  platform,
}: {
  platformUserId: string;
  platform: SupportedDirectPostingSocialIntegration;
}): Promise<{
  default: WarmupScheduleWithExtras | null;
  reddit_karma_builder: WarmupScheduleWithExtras | null;
}> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const [defaultResponse, karmaBuilderResponse] = await Promise.all([
    axios
      .get<{
        data: WarmupScheduleWithExtras;
      }>('/api/warmup-schedule', {
        params: { platformUserId, platform, warmupType: 'default' },
        headers: { Authorization: `Bearer ${token}` },
      })
      .catch(() => null),
    platform === 'reddit'
      ? axios
          .get<{
            data: WarmupScheduleWithExtras;
          }>('/api/warmup-schedule', {
            params: { platformUserId, platform, warmupType: 'reddit_karma_builder' },
            headers: { Authorization: `Bearer ${token}` },
          })
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  return {
    default: defaultResponse?.data.data || null,
    reddit_karma_builder: karmaBuilderResponse?.data.data || null,
  };
};

type Options = Parameters<typeof getWarmupScheduleDetails>;

export const getWarmupScheduleDetailsQueryKey = (options: Options) =>
  [QUERY_KEYS.WARMUP_SCHEDULE, ...(options || [])] as const;

export const getAllWarmupScheduleDetailsQueryKey = (
  options: Parameters<typeof getAllWarmupScheduleDetails>
) => [QUERY_KEYS.WARMUP_SCHEDULE, 'all', ...(options || [])] as const;
