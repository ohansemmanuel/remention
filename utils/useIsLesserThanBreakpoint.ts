import { useMediaQuery } from '@mantine/hooks';
import { MantineSize, em, getBreakpointValue, useMantineTheme } from '@mantine/core';

export const useIsLesserThanBreakpoint = (size: MantineSize) => {
  const theme = useMantineTheme();
  const breakpointValue = getBreakpointValue(theme.breakpoints[size]);
  const isLesserThanBreakpoint = useMediaQuery(`(max-width: ${em(breakpointValue)})`);

  return isLesserThanBreakpoint;
};
