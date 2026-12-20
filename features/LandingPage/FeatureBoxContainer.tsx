import { Flex } from '@mantine/core';
import React, { PropsWithChildren } from 'react';

export const FeatureBoxContainer = ({
  children,
  isMobileViewport,
}: PropsWithChildren<{ isMobileViewport: boolean }>) => (
  <Flex
    gap="lg"
    sx={{
      flexDirection: isMobileViewport ? 'column' : 'row',
    }}
  >
    {children}{' '}
  </Flex>
);
