import React from 'react';
import { useLocalStorage } from '@mantine/hooks';
import { Group, Stack, Switch, Text, Title } from '@mantine/core';

import { LOCAL_STORAGE_KEY } from '@app/constants/storage';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { Item } from '@app/ui-lib/components/Item';
import { IconBallpen } from '@tabler/icons-react';

export const UserInterfaceSettings = () => {
  const [automaticReadMentionsEnabled, setAutomaticReadMentionsEnabled] = useLocalStorage({
    key: LOCAL_STORAGE_KEY.automatic_read_mentions_enabled,
    defaultValue: true,
  });

  return (
    <>
      <Title order={3} size="h6" opacity={0.9}>
        User Interface
      </Title>

      <ItemGroup>
        <Item
          variant="switch"
          checked={automaticReadMentionsEnabled}
          onClick={() => {
            setAutomaticReadMentionsEnabled(!automaticReadMentionsEnabled);
          }}
        >
          <Item.Avatar>
            <IconBallpen size={24} />
          </Item.Avatar>
          <Item.Content>
            <Item.Title>Automatic read mentions</Item.Title>
            <Item.Description>
              Automatically mark mentions as read when you click to view them
            </Item.Description>
          </Item.Content>
        </Item>
      </ItemGroup>
    </>
  );
};
