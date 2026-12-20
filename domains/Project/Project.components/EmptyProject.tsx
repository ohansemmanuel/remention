import { IconPlus } from '@tabler/icons-react';
import { Center, Stack, Text, Box } from '@mantine/core';

import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { RiveEmptyState } from '@app/ui-lib/components/Rive/RiveEmptyState';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';

type EmptyProjectProps = {
  onClick: () => void;
};

export const EmptyProject = ({ onClick }: EmptyProjectProps) => {
  return (
    <Center mih="50vh">
      <FadeIn>
        <Stack align="center" mt="xl">
          <Box h={120} w={200}>
            <RiveEmptyState animation="stack" />
          </Box>
          <Text size="sm" color="dimmed">
            No projects created yet
          </Text>
          <TranslucentButton color="pink" onClick={onClick} leftIcon={<IconPlus size={18} />}>
            Create your first project
          </TranslucentButton>
        </Stack>
      </FadeIn>
    </Center>
  );
};
