import React from 'react';
import { IconCrown } from '@tabler/icons-react';
import { ActionIcon, Tooltip } from '@mantine/core';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';

export const BusinessOnlyTemplateBadge = () => {
  // Plans don't exist when billing is off, so nothing is "business only"
  if (!isBillingEnabled()) {
    return null;
  }

  return (
    <Tooltip
      multiline
      maw={200}
      withinPortal
      color="dark.8"
      label="Only available on Business Plans e.g., Max"
    >
      <ActionIcon size="sm" bg="yellow.9" variant="filled">
        <IconCrown size={18} color="yellow" strokeWidth={2} />
      </ActionIcon>
    </Tooltip>
  );
};
