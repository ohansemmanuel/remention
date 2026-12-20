import React, { useState } from 'react';
import { IconTrash } from '@tabler/icons-react';
import { Button, Group, Text, Popover } from '@mantine/core';

import { getNodeDropdownSharedStyles } from '../Automation.utils/getNodeDropdownSharedStyles';

export const DeleteNode = ({ handleDelete }: { handleDelete: () => void }) => {
  const [opened, setOpened] = useState(false);

  return (
    <Popover width={200} position="bottom" withArrow shadow="md" opened={opened}>
      <Popover.Target>
        <Button size="xs" compact color="red" variant="subtle" onClick={() => setOpened(true)}>
          <IconTrash size={16} color="red" />
        </Button>
      </Popover.Target>

      <Popover.Dropdown sx={getNodeDropdownSharedStyles}>
        <Text size="sm" opacity={0.8}>
          Are you sure you want to delete this node?
        </Text>

        <Group mt="sm">
          <Button
            size="xs"
            compact
            color="red"
            variant="filled"
            onClick={() => {
              handleDelete();
              setOpened(false);
            }}
          >
            Yes, delete
          </Button>
          <Button size="xs" compact color="gray" variant="filled" onClick={() => setOpened(false)}>
            Cancel
          </Button>
        </Group>
      </Popover.Dropdown>
    </Popover>
  );
};
