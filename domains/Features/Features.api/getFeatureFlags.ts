import axios from 'axios';

import { FeatureFlags } from '@app/constants/features';
import { QUERY_KEYS } from '@app/constants/queryKeys';

export type GetFeatureFlagsResponse = {
  type: 'success';
  data: FeatureFlags;
};

export const getFeatureFlagsQueryKey = () => [QUERY_KEYS.FEATURE_FLAGS] as const;

export const getFeatureFlags = async ({ token }: { token: string }) => {
  const response = await axios.get<GetFeatureFlagsResponse>('/api/features', {
    headers: { Authorization: `Bearer ${token}` },
  });

  return response.data.data;
};
