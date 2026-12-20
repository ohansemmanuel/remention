import { IconPlugConnectedX, IconExternalLink } from '@tabler/icons-react';
import {
  Box,
  Code,
  Text,
  Group,
  Stack,
  Anchor,
  ThemeIcon,
  Tooltip,
  CopyButton,
} from '@mantine/core';

import { OptionalFeature, OPTIONAL_FEATURES } from '@app/constants/features';

type Props = {
  feature: OptionalFeature;
  /**
   * card: standalone block in place of the feature's UI
   * inline: one line, e.g. inside a list item description or under a disabled button
   */
  variant?: 'card' | 'inline';
};

const EnvVarCode = ({ envVar }: { envVar: string }) => (
  <CopyButton value={envVar} timeout={1500}>
    {({ copied, copy }) => (
      <Tooltip label={copied ? 'Copied' : 'Copy name'} color="dark.6" withinPortal>
        <Code
          onClick={(event) => {
            // Inline variant often sits inside a clickable list item
            event.stopPropagation();
            copy();
          }}
          sx={(t) => ({
            cursor: 'pointer',
            color: t.colors.gray[3],
            background: t.colors.dark[5],
            whiteSpace: 'nowrap',
          })}
        >
          {envVar}
        </Code>
      </Tooltip>
    )}
  </CopyButton>
);

/**
 * Shown wherever an optional feature is off because its env vars are not set.
 * The single place that explains to self-hosters how to switch a feature on.
 */
export const FeatureNotConfigured = ({ feature, variant = 'card' }: Props) => {
  const { label, envVars, setupUrl, whenDisabled } = OPTIONAL_FEATURES[feature];

  if (variant === 'inline') {
    return (
      <Group spacing={6} align="center">
        <Text size="xs" color="dimmed">
          Not configured. Add
        </Text>
        {envVars.map((envVar) => (
          <EnvVarCode key={envVar} envVar={envVar} />
        ))}
        <Text size="xs" color="dimmed">
          to enable
        </Text>
      </Group>
    );
  }

  return (
    <Box
      p="md"
      sx={(t) => ({
        borderRadius: t.radius.lg,
        background: t.colors.dark[8],
        border: `1px dashed ${t.colors.dark[4]}`,
      })}
    >
      <Group noWrap align="flex-start" spacing="md">
        <ThemeIcon size="lg" radius="md" variant="light" color="gray">
          <IconPlugConnectedX size={18} />
        </ThemeIcon>

        <Stack spacing="xs" sx={{ flex: 1, minWidth: 0 }}>
          <Stack spacing={2}>
            <Text size="sm" fw={600}>
              {label} is not configured
            </Text>
            <Text size="sm" color="dimmed">
              {whenDisabled}
            </Text>
          </Stack>

          <Group spacing={6}>
            <Text size="xs" color="dimmed">
              To enable it, add
            </Text>
            {envVars.map((envVar) => (
              <EnvVarCode key={envVar} envVar={envVar} />
            ))}
            <Text size="xs" color="dimmed">
              to your environment and restart the server.
            </Text>
          </Group>

          <Anchor href={setupUrl} target="_blank" rel="noopener noreferrer" size="xs">
            <Group spacing={4}>
              Get the keys
              <IconExternalLink size={12} />
            </Group>
          </Anchor>
        </Stack>
      </Group>
    </Box>
  );
};
