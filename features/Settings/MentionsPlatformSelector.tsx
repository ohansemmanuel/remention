import { useMemo, useState } from 'react';
import { useMutation } from 'react-query';
import { showNotification } from '@mantine/notifications';
import { Button, Stack, Title } from '@mantine/core';

import { Item } from '@app/ui-lib/components/Item';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { platforms } from '@app/domains/Mention/Mention.constants/platforms';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { PlatformAvatar } from '@app/domains/Mention/Mention.components/PlatformAvatar';
import { FeatureNotConfigured } from '@app/domains/Features/Features.components/FeatureNotConfigured';
import { updateWorkspaceSettings } from '@app/domains/Workspace/Workspace.api/updateWorkspaceSettings';

type Props = {
  workspaceId: Workspace['id'];
  disabledByPlan: string[]; // platform ids unavailable due to plan
  initiallyDisabled: MentionPlatform[]; // user-disabled platforms
};

/**
 * Plans only exist when billing is on
 */
const getAvailabilityLabel = (isUnavailable: boolean) => {
  if (!isBillingEnabled()) {
    return isUnavailable ? 'Unavailable on this instance' : 'Available on this instance';
  }

  return isUnavailable ? 'Unavailable on your current plan' : 'Included in your current plan';
};

export const MentionsPlatformSelector = ({
  workspaceId,
  disabledByPlan,
  initiallyDisabled,
}: Props) => {
  const { getUnconfiguredPlatformFeature } = useFeatureFlags();

  const allMentionPlatforms = platforms
    .map((p) => p.type)
    .filter((p) => p !== 'tiktok' && p !== 'instagram');

  /**
   * Plan-restricted and unconfigured (missing server keys) platforms can't be toggled
   */
  const isLocked = (platform: string) =>
    disabledByPlan.includes(platform) || getUnconfiguredPlatformFeature(platform) !== null;

  const initiallyEnabled = useMemo(
    () =>
      allMentionPlatforms.filter(
        (p) => !initiallyDisabled.includes(p as MentionPlatform) && !disabledByPlan.includes(p)
      ),
    [initiallyDisabled, disabledByPlan]
  );

  const [enabled, setEnabled] = useState<string[]>(initiallyEnabled);
  const [savedEnabled, setSavedEnabled] = useState<string[]>(initiallyEnabled);

  const hasChanges = useMemo(() => {
    if (enabled.length !== savedEnabled.length) return true;
    const sorted = [...enabled].sort();
    const sortedSaved = [...savedEnabled].sort();
    return sorted.some((p, i) => p !== sortedSaved[i]);
  }, [enabled, savedEnabled]);

  const mutation = useMutation(
    async (nextEnabled: string[]) => {
      // For plan-restricted or unconfigured platforms: preserve whatever state they had when
      // the page loaded (user can't toggle them, so we shouldn't silently change them).
      // For toggleable platforms: use the user's current selection.
      const disabled = allMentionPlatforms.filter((p) => {
        if (isLocked(p)) {
          return initiallyDisabled.includes(p as MentionPlatform);
        }
        return !nextEnabled.includes(p);
      }) as MentionPlatform[];

      return updateWorkspaceSettings({ workspaceId, disabledPlatforms: disabled });
    },
    {
      onSuccess: (_data, savedState) => {
        setSavedEnabled(savedState);
        showNotification({
          color: 'green',
          title: 'Platforms updated',
          message: 'Your platform settings have been saved. Mentions will be fetched shortly.',
        });
      },
      onError: (error: unknown) => {
        showNotification({
          color: 'red',
          title: 'Something went wrong',
          message:
            error instanceof Error
              ? error.message
              : 'Failed to update platform settings. Please try again',
        });
      },
    }
  );

  const handleToggle = (platformType: string) => {
    if (isLocked(platformType)) return;

    const nextEnabled = enabled.includes(platformType)
      ? enabled.filter((p) => p !== platformType)
      : [...enabled, platformType];

    setEnabled(nextEnabled);
  };

  const handleSave = () => {
    mutation.mutate(enabled);
  };

  return (
    <Stack spacing="md">
      <Title order={3} size="h6" opacity={0.9}>
        Active Mentions Platforms
      </Title>

      <ItemGroup>
        {allMentionPlatforms.map((type) => {
          const meta = platforms.find((p) => p.type === type);
          const unconfiguredFeature = getUnconfiguredPlatformFeature(type);
          const isUnavailable = isLocked(type);
          const isChecked = enabled.includes(type) && !isUnavailable;

          return (
            <Item
              key={type}
              variant="checkbox"
              checked={isChecked}
              onClick={() => handleToggle(type)}
              active={!isUnavailable}
            >
              <Item.Avatar>
                <PlatformAvatar platform={type} size="md" />
              </Item.Avatar>

              <Item.Content>
                <Item.Title>{meta?.name ?? type}</Item.Title>
                <Item.Description>
                  {(() => {
                    if (unconfiguredFeature) {
                      return (
                        <FeatureNotConfigured feature={unconfiguredFeature} variant="inline" />
                      );
                    }

                    return getAvailabilityLabel(isUnavailable);
                  })()}
                </Item.Description>
              </Item.Content>
            </Item>
          );
        })}
      </ItemGroup>

      <Button
        fullWidth
        onClick={handleSave}
        my="xl"
        disabled={!hasChanges}
        loading={mutation.isLoading}
      >
        Save Changes
      </Button>
    </Stack>
  );
};
