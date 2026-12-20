import React, { PropsWithChildren } from 'react';
import { AlertCircle } from 'tabler-icons-react';
import { Text, Group, Card, Box, Skeleton, Stack } from '@mantine/core';

import { FadeIn } from './FadeIn';
import { TextButton } from './TextButton';
import { getReadableNumeralCount } from '../utils/getReadableNumeralCount';

type SingleValueEmailStatCardProps = {
  title: string;
  value: number | string;
  comparisonText: string;
  percentageChange: number;
};

export const SingleValueEmailStatCard = (
  props: PropsWithChildren<SingleValueEmailStatCardProps>
) => {
  const { title, value } = props;
  const isPositive = props.percentageChange >= 0;
  const gradientColors = isPositive ? ['green'] : ['red'];

  return (
    <Card
      p="xs"
      radius="lg"
      sx={(t) => ({
        minHeight: '75px',
        width: '250px',
        cursor: 'pointer',
        backgroundImage: `linear-gradient(
            180deg,
            ${t.colors.dark[7]} 0%,
            ${t.colors.dark[7]} 85%,
            ${t.colors[gradientColors[0]][6]} 100%
          )`,

        ':hover': {
          shadow: 'xl',
          background: t.colors.dark[8],
          transform: 'scale(1.05)',
          transition: 'transform 0.2s ease-in-out',
          backgroundImage: `linear-gradient(
              180deg,
              ${t.colors.dark[7]} 0%,
              ${t.colors.dark[7]} 60%,
              ${t.colors[gradientColors[0]][9]} 100%
            )`,
        },

        ':active': {
          transform: 'scale(0.98)',
          transition: 'transform 0.1s ease-in-out',
        },
      })}
    >
      <Box
        p="xs"
        sx={(theme) => ({
          borderRadius: theme.radius.md,
        })}
      >
        <Text size="sm" c="gray.0" mb="xs" opacity={0.7}>
          {title}
        </Text>

        <Box
          px="xl"
          pb="xl"
          sx={(theme) => ({
            borderRadius: theme.radius.md,
          })}
        >
          <FadeIn key={`${title}_${value}`}>
            <Text
              c="gray.1"
              weight="bold"
              align="center"
              sx={{
                fontSize: '3rem',
              }}
            >
              {typeof value === 'number' ? getReadableNumeralCount(value) : value}
            </Text>
          </FadeIn>

          <Group
            mt="xs"
            spacing={4}
            sx={{
              justifyContent: 'center',
            }}
          >
            <Text size="xs" c={isPositive ? 'green' : 'red'} weight={700}>
              {isPositive ? '▲' : '▼'} {Math.abs(props.percentageChange)}%
            </Text>

            <Text size="xs" c="gray.0" opacity={0.7} weight={500}>
              {props.comparisonText}
            </Text>
          </Group>
        </Box>
      </Box>
    </Card>
  );
};

const Loader = () => {
  return (
    <Card
      p={0}
      radius="lg"
      sx={(t) => ({
        width: '250px',
        minHeight: '200px',
        background: t.colors.dark[7],
      })}
    >
      <Box
        sx={{
          height: '100%',
          position: 'relative',
        }}
      >
        <Box px="xl" pt="xl">
          <Skeleton height={12} width="50%" radius="xl" />
        </Box>

        <Stack px="xl" pb="xl">
          <Skeleton height={48} width={48} radius="100%" mt="lg" ml="xl" mx="auto" />

          <Group mt="xs" spacing={4} sx={{ justifyContent: 'center' }}>
            <Skeleton height={12} width={30} radius="xl" />
            <Skeleton height={12} width={70} radius="xl" />
          </Group>
        </Stack>

        <Skeleton height={30} width="100%" sx={{ position: 'absolute', bottom: 0 }} radius={0} />
      </Box>
    </Card>
  );
};

const Error = ({ retry, title }: { retry: () => void; title: string }) => {
  return (
    <Card
      p={0}
      radius="lg"
      sx={(t) => ({
        width: '250px',
        minHeight: '200px',
        background: t.colors.dark[7],
      })}
    >
      <Box
        sx={{
          height: '100%',
          position: 'relative',
        }}
      >
        <Box px="xl" pt="lg">
          <Text size="sm" c="gray.0" mb="xs" opacity={0.7}>
            {title}
          </Text>
        </Box>

        <Stack px="xl" my="xl" spacing={2} align="center">
          <AlertCircle size={35} color="grey" />

          <TextButton mx="auto" variant="outline" onClick={retry} color="red">
            Try again
          </TextButton>
        </Stack>

        <Skeleton
          height={30}
          radius={0}
          width="100%"
          animate={false}
          sx={{ position: 'absolute', bottom: 0 }}
        />
      </Box>
    </Card>
  );
};

SingleValueEmailStatCard.Loader = Loader;
SingleValueEmailStatCard.Error = Error;
