import { Box, Text, Group, useMantineTheme, Space } from '@mantine/core';
import { IconBulb, IconWorldOff, IconTagOff, IconArrowRight } from '@tabler/icons-react';

import { Popup } from '@app/ui-lib/components/Popup';
import { Item } from '@app/ui-lib/components/Item';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';

type Props = {
  opened: boolean;
  onClose: () => void;
};

const tips = [
  {
    icon: IconWorldOff,
    color: 'cyan',
    title: 'Remove unused platforms',
    description:
      "Disable platforms you don't need in Settings → Workspace → Active Mentions Platforms. Fewer platforms means fewer mentions and lower credit usage",
    path: 'Settings → Workspace tab → Active Mentions Platforms',
  },
  {
    icon: IconTagOff,
    color: 'grape',
    title: 'Remove unneeded keywords',
    description:
      'Review tracked keywords in Settings → Project and remove broad or irrelevant ones. Fewer keywords means fewer mentions to fetch and enrich, reducing credit usage',
    path: 'Settings → Project tab → Keywords',
  },
];

/**
 * Modal showing tips on how to minimise credit consumption.
 * Accessible from the credit ring indicator in the sidebar and the billing settings page.
 */
export const CreditSavingTipsModal = ({ opened, onClose }: Props) => {
  const theme = useMantineTheme();

  return (
    <Popup isOpen={opened} onClose={onClose} size="lg">
      <Popup.Header>Save Your Credits</Popup.Header>
      <Popup.Description>
        A few simple tweaks to your workspace settings can significantly reduce your credit usage
      </Popup.Description>

      <Popup.Body>
        <Space h="md" />
        <ItemGroup>
          {tips.map((tip) => (
            <Item key={tip.title}>
              <Item.Avatar size={42} radius="xl">
                <tip.icon size={22} />
              </Item.Avatar>
              <Item.Content>
                <Item.Title size="sm" color="white">
                  {tip.title}
                </Item.Title>
                <Item.Description size="sm" lh={1.5}>
                  {tip.description}
                </Item.Description>
                <Group spacing={4} mt={4}>
                  <IconArrowRight size={12} color={theme.colors.dark[3]} />
                  <Text size="xs" color="dimmed" weight={500}>
                    {tip.path}
                  </Text>
                </Group>
              </Item.Content>
            </Item>
          ))}

          {/* General tip */}
          <Box
            mt="xl"
            p="sm"
            sx={{
              borderRadius: theme.radius.lg,
              background: theme.fn.rgba(theme.colors.yellow[9], 0.08),
              border: `1px solid ${theme.fn.rgba(theme.colors.yellow[7], 0.15)}`,
            }}
          >
            <Group spacing="xs" noWrap>
              <IconBulb size={16} color={theme.colors.yellow[5]} style={{ flexShrink: 0 }} />
              <Text size="xs" color="dimmed" lh={1.5}>
                Credits are consumed when fetching mentions, enriching them with AI, generating
                replies, and running automations. The fewer mentions your workspace processes, the
                fewer credits you will use.
              </Text>
            </Group>
          </Box>
        </ItemGroup>
      </Popup.Body>
    </Popup>
  );
};
