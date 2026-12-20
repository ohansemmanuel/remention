import { ScrollArea } from '@mantine/core';
import { Popup } from '@app/ui-lib/components/Popup';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';

import { SubscriptionPlans } from './SubscriptionPlans';
import { WorkspaceSubscriptionTier } from '../Workspace.types/WorkspaceSubscription';

export const SubscriptionPlansPopup = ({
  activePlan,
  isOpen,
  onClose,
}: {
  activePlan: WorkspaceSubscriptionTier | undefined;
  isOpen: boolean;
  onClose: () => void;
}) => {
  // Every upgrade prompt opens this popup; there is nothing to upgrade to when billing is off
  if (!isBillingEnabled()) {
    return null;
  }

  return (
    <Popup size="xl" bg="transparent" isOpen={isOpen} onClose={onClose}>
      <Popup.Header> </Popup.Header>
      <Popup.Body>
        <ScrollArea h={600}>
          <SubscriptionPlans activePlan={activePlan ?? undefined} />
        </ScrollArea>
      </Popup.Body>
    </Popup>
  );
};
