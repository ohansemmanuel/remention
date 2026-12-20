import React from 'react';
import { ActionIcon, Tooltip } from '@mantine/core';
import { IconPlugConnectedX } from '@tabler/icons-react';

import { OptionalFeature, OPTIONAL_FEATURES } from '@app/constants/features';

/**
 * Marks a template that needs an optional feature this server has not configured
 */
export const NotConfiguredTemplateBadge = ({ feature }: { feature: OptionalFeature }) => (
  <Tooltip
    multiline
    maw={240}
    withinPortal
    color="dark.8"
    label={`${OPTIONAL_FEATURES[feature].label} is not configured. Add ${OPTIONAL_FEATURES[
      feature
    ].envVars.join(', ')} to enable`}
  >
    <ActionIcon size="sm" bg="dark.4" variant="filled">
      <IconPlugConnectedX size={16} strokeWidth={2} />
    </ActionIcon>
  </Tooltip>
);
