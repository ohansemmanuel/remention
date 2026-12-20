import { useCallback } from 'react';
import { useQuery } from 'react-query';
import { useUser } from 'next-firebase-auth';

import {
  OptionalFeature,
  getIntegrationFeature,
  getMentionPlatformFeature,
} from '@app/constants/features';

import { getFeatureFlags, getFeatureFlagsQueryKey } from '../Features.api/getFeatureFlags';

/**
 * Which optional features the server has env vars for.
 *
 * `isEnabled` is optimistic: it returns true until the flags have loaded,
 * so configured installs never flash a "not configured" state. Server routes
 * guard every disabled feature, so an early click fails gracefully.
 */
export const useFeatureFlags = () => {
  const user = useUser();

  const query = useQuery(
    getFeatureFlagsQueryKey(),
    async () => {
      const token = await user.getIdToken();
      if (!token) throw new Error('No token available');

      return getFeatureFlags({ token });
    },
    {
      enabled: !!user.id,
      staleTime: Infinity,
      refetchOnWindowFocus: false,
    }
  );

  const isEnabled = useCallback(
    (feature: OptionalFeature) => query.data?.[feature] ?? true,
    [query.data]
  );

  /**
   * The feature a mention platform needs, if it is off. Null when the platform can be searched.
   */
  const getUnconfiguredPlatformFeature = useCallback(
    (platform: string): OptionalFeature | null => {
      const feature = getMentionPlatformFeature(platform);
      return feature && !isEnabled(feature) ? feature : null;
    },
    [isEnabled]
  );

  /**
   * The feature holding an integration's OAuth keys, if it is off. Null when it can be connected.
   */
  const getUnconfiguredIntegrationFeature = useCallback(
    (integration: string): OptionalFeature | null => {
      const feature = getIntegrationFeature(integration);
      return feature && !isEnabled(feature) ? feature : null;
    },
    [isEnabled]
  );

  return {
    isEnabled,
    isLoading: query.isLoading,
    getUnconfiguredPlatformFeature,
    getUnconfiguredIntegrationFeature,
  };
};
