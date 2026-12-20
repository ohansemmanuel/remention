import { Text } from '@mantine/core';

export const ListGroupTitle = ({ children }: { children: string }) => (
  <Text mb="sm" size="sm" fw={500} color="dimmed">
    {children}
  </Text>
);
