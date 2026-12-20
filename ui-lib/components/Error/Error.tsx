import { AlertCircle } from 'tabler-icons-react';
import { Text, Stack, Button, Center } from '@mantine/core';
import { TextButton } from '../TextButton';

export const Error = ({ label, retry }: { label: string; retry: () => void }) => (
  <Center w="100%" h="100%">
    <Stack align="center">
      <AlertCircle size={100} color="grey" />
      <Text color="dimmed" size="sm">
        {label}
      </Text>

      <Button mx="auto" onClick={retry} color="red">
        Try again
      </Button>
    </Stack>
  </Center>
);

const Small = ({ label, retry }: { label: string; retry: () => void }) => (
  <Center w="100%" h="100%">
    <Stack align="center" spacing="xs">
      <Stack spacing={5} align="center">
        <AlertCircle size={40} color="grey" />
        <Text color="dimmed" size="sm">
          {label}
        </Text>
      </Stack>

      <TextButton size="xs" compact mx="auto" onClick={retry} color="red">
        Try again
      </TextButton>
    </Stack>
  </Center>
);

Error.Small = Small;
