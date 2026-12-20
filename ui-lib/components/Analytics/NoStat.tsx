import React from 'react';
import { SearchOff } from 'tabler-icons-react';
import { Box, Center, Stack, Text } from '@mantine/core';

export const NoStat = ({ description = 'No results found' }: { description?: string }) => (
  <Center mih={300}>
    <Box mt="xl">
      <Stack align="center">
        <SearchOff size={130} color="grey" />
      </Stack>

      <Stack align="center" mt="xl">
        <Text size="md" color="dimmed">
          {description}
        </Text>
      </Stack>
    </Box>
  </Center>
);
