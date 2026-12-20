import { Flex, Group, Paper, rem, Text } from '@mantine/core';
import React from 'react';

const FiveStars = () => (
  <Group spacing={1} py="xs">
    {new Array(5).fill(null).map((_, index) => (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        width="24"
        height="24"
        fill="yellow"
        key={index}
      >
        <path d="M0 0h24v24H0z" fill="none" />
        <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
      </svg>
    ))}
  </Group>
);

export const InitialTestimonials = ({ isMobileViewport }: { isMobileViewport: boolean }) => (
  <Flex
    px="sm"
    gap={rem(20)}
    sx={{
      justifyContent: 'space-between',
      flexDirection: isMobileViewport ? 'column' : 'row',
    }}
  >
    <Paper
      p="sm"
      sx={{
        flex: '1 1 0',
        transform: 'rotate(-2deg)',
      }}
    >
      <Text>It&apos;s been super helpful for our brand visibility!</Text>
      <FiveStars />
    </Paper>

    <Paper
      p="sm"
      sx={{
        flex: '1 1 0',
        transform: 'rotate(2deg)',
      }}
    >
      <Text>The ease of use is unmatched. Stellar UX for sure</Text>
      <FiveStars />
    </Paper>

    <Paper
      p="sm"
      sx={{
        flex: '1 1 0',
      }}
    >
      <Text>Remention&apos;s tracking and AI-crafted replies have completely won me over</Text>
      <FiveStars />
    </Paper>
  </Flex>
);
