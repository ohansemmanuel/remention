import { Anchor, Box, Stack, Text } from '@mantine/core';

import { ROUTES } from '@app/constants/routes';
import { useApp } from '@app/ui-lib/contexts/AppContext';
import { RiveEmptyState } from '@app/ui-lib/components/Rive/RiveEmptyState';

export const NoAvailablePlatforms = () => {
  const { workspace, currentProject } = useApp();

  if (!currentProject) return null;

  const href = `${ROUTES.settings
    .replace(':workspace', workspace.slug)
    .replace(':project', currentProject.slug)}#workspace`;

  return (
    <Stack align="center" spacing="md" py="xl">
      <Box w={200} h={100}>
        <RiveEmptyState animation="plug" />
      </Box>

      <Text size="sm" color="dimmed">
        All platforms disabled. Enable them in <Anchor href={href}>Settings</Anchor>
      </Text>
    </Stack>
  );
};
