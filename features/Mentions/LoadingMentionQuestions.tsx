import { rem } from '@mantine/core';
import { Clock, HourglassHigh, Refresh } from 'tabler-icons-react';

import { Item } from '@app/ui-lib/components/Item';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';

export const LoadingMentionQuestions = () => (
  <ItemGroup>
    <Item>
      <Item.Avatar color="pink">
        <Clock size={rem(24)} />
      </Item.Avatar>
      <Item.Content>
        <Item.Title>How long does it take?</Item.Title>
        <Item.Description>
          Usually takes about 30 seconds. For larger datasets, it might take up to 2 minutes
        </Item.Description>
      </Item.Content>
    </Item>

    <Item>
      <Item.Avatar color="indigo">
        <Refresh size={rem(24)} />
      </Item.Avatar>
      <Item.Content>
        <Item.Title>Should I refresh the page?</Item.Title>
        <Item.Description>
          No need to refresh - the page will update automatically once the data is ready
        </Item.Description>
      </Item.Content>
    </Item>

    <Item>
      <Item.Avatar color="violet">
        <HourglassHigh size={rem(24)} />
      </Item.Avatar>
      <Item.Content>
        <Item.Title>What should I do in the meantime?</Item.Title>
        <Item.Description>
          You can check other sections of the app or simply wait for the data to be ready
        </Item.Description>
      </Item.Content>
    </Item>
  </ItemGroup>
);
