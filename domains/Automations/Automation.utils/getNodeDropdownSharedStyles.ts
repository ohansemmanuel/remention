import { MantineTheme, rem } from '@mantine/core';

export const getNodeDropdownSharedStyles = (t: MantineTheme) => ({
  border: 0,
  minWidth: rem(150),
  paddingTop: t.spacing.xs,
  paddingBottom: t.spacing.xs,
  background: t.colors.dark[7],
  // transform: 'scale(0.7) translateY(-40%) translateX(-20%)',
});
