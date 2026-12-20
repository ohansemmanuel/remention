import { Group, Image } from '@mantine/core';

export const MentionImages = ({ images }: { images?: string[] | null | undefined }) => {
  if (!images || images.length === 0) {
    return null;
  }

  return (
    <Group my="xs">
      {images.slice(0, 3).map((image) => (
        <Image src={image} alt="Mention image" radius="md" maw={100} />
      ))}
    </Group>
  );
};
