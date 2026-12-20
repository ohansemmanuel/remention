import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Box, Group, Image, Loader, Text } from '@mantine/core';

export const ChatLoading = ({ text }: { text?: string }) => {
  return (
    <FadeIn>
      <Group align="flex-start">
        <Image src="/images/brand/icon.png" width={25} height={25} radius="50%" />
        <Box
          px="md"
          py="xs"
          sx={(t) => ({
            position: 'relative',
            borderRadius: t.radius.xl,
            background: t.colors.dark[7],
          })}
        >
          <Group spacing="sm" align="center">
            {text && <Text size="md">{text}</Text>}

            <Loader size="sm" variant="dots" />
          </Group>
        </Box>
      </Group>
    </FadeIn>
  );
};
