import React from 'react';
import { Skeleton, Box } from '@mantine/core';

export const TextBodyLoader = () => (
  <Box>
    <Skeleton height={20} radius="md" />
    <Skeleton height={20} mt="sm" radius="md" />
    <Skeleton height={20} mt="sm" width="70%" radius="md" />
  </Box>
);
