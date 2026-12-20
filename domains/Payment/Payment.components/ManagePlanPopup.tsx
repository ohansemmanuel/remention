import { Button, rem, Stack } from '@mantine/core';
import { IconStatusChange, IconX } from '@tabler/icons-react';

import { Item } from '@app/ui-lib/components/Item';
import { Popup } from '@app/ui-lib/components/Popup';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';

type ManagePlanPopupProps = {
  isOpen: boolean;
  onClose: () => void;
};

const openCrispChat = () => {
  if (typeof window !== 'undefined' && window.$crisp) {
    window.$crisp.push(['do', 'chat:open']);
  }
};

export const ManagePlanPopup = ({ isOpen, onClose }: ManagePlanPopupProps) => {
  return (
    <Popup isOpen={isOpen} onClose={onClose} size="md">
      <Popup.Header>Manage Plan</Popup.Header>
      <Popup.Description>How can we help you manage your subscription?</Popup.Description>

      <Popup.Body>
        <Stack spacing="md" mt="xl">
          <ItemGroup>
            <Item>
              <Item.Avatar>
                <IconStatusChange size={rem(24)} />
              </Item.Avatar>
              <Item.Content>
                <Item.Title>Change Plan</Item.Title>
                <Item.Description>
                  Looking to upgrade or downgrade? Use the plan selection options at the bottom of
                  the billing page
                </Item.Description>
              </Item.Content>
            </Item>

            <Item onClick={openCrispChat} actionLabel="Contact us">
              <Item.Avatar>
                <IconX size={rem(24)} />
              </Item.Avatar>
              <Item.Content>
                <Item.Title>Cancel Subscription</Item.Title>
                <Item.Description>Get in touch and we'll help you right away</Item.Description>
              </Item.Content>
            </Item>
          </ItemGroup>

          <Button onClick={onClose} mt="xl">
            Got it
          </Button>
        </Stack>
      </Popup.Body>
    </Popup>
  );
};
