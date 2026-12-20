import React from 'react';
import { Space } from '@mantine/core';

import { Item } from '@app/ui-lib/components/Item';
import { Popup } from '@app/ui-lib/components/Popup';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { PlatformAvatar } from '@app/domains/Mention/Mention.components/PlatformAvatar';

type XCharacterLimitPopupProps = {
  isOpen: boolean;
  onClose: () => void;
  onLimitSelect: (limit: 280 | 2800) => void;
  limit: 280 | 2800;
};

export const XCharacterLimitPopup = ({
  isOpen,
  onClose,
  limit,
  onLimitSelect,
}: XCharacterLimitPopupProps) => (
  <Popup isOpen={isOpen} onClose={onClose} size="md">
    <Popup.Header>Character limit</Popup.Header>

    <ItemGroup>
      <Item
        variant="checkbox"
        checked={limit === 280}
        onClick={() => {
          onLimitSelect(280);
          onClose();
        }}
      >
        <Item.Avatar>
          <PlatformAvatar platform="x" />
        </Item.Avatar>
        <Item.Content>
          <Item.Title>Free</Item.Title>
          <Item.Description>280 characters </Item.Description>
        </Item.Content>
      </Item>

      <Item
        variant="checkbox"
        checked={limit !== 280}
        onClick={() => {
          onLimitSelect(2800);
          onClose();
        }}
      >
        <Item.Avatar>
          <PlatformAvatar platform="x" />
        </Item.Avatar>
        <Item.Content>
          <Item.Title>Basic+ and Premium+</Item.Title>
          <Item.Description>Under 25,000 characters </Item.Description>
        </Item.Content>
      </Item>
    </ItemGroup>

    <Space h="xl" />
  </Popup>
);
