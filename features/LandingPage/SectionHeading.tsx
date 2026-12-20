import { Box, rem, Text, Title } from '@mantine/core';
import React, { PropsWithChildren, ReactNode } from 'react';

type Props = { title: ReactNode; subtitle: ReactNode };

export const SectionHeading = ({ title, children, subtitle }: PropsWithChildren<Props>) => (
  <Box>
    <Title
      mb="sm"
      order={2}
      sx={(t) => ({
        fontWeight: 700,
        fontSize: rem(50),
        lineHeight: rem(50),
        textAlign: 'start',

        [t.fn.smallerThan('md')]: {
          fontSize: rem(50),
          lineHeight: rem(50),
        },

        [t.fn.smallerThan('sm')]: {
          fontSize: rem(40),
          lineHeight: rem(40),
        },
      })}
    >
      {children || title}
    </Title>
    <Text
      fw={700}
      sx={(t) => ({
        color: t.primaryColor,
        fontSize: rem(30),
        [t.fn.smallerThan('md')]: {
          fontSize: rem(20),
        },
      })}
    >
      {subtitle}
    </Text>
  </Box>
);
