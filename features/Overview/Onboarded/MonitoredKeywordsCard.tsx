import { rem, Card, Paper, Text, Center } from '@mantine/core';

import { getReadableNumeralCount } from '@app/ui-lib/utils/getReadableNumeralCount';

export const MonitoredKeywordsCard = ({ keywordsCount }: { keywordsCount: number }) => {
  return (
    <Paper
      p={rem(5)}
      radius="xl"
      sx={(t) => ({
        background: t.colors.dark[8],
      })}
    >
      <Card
        p="xl"
        radius="xl"
        shadow="none"
        sx={(t) => ({
          height: '300px',
          cursor: 'pointer',
          textAlign: 'center',
          background: t.colors.dark[9],
        })}
      >
        <Text size="xs" sx={(t) => ({ color: t.colors.gray[4], fontWeight: 600 })}>
          Monitored Keywords
        </Text>

        <Center sx={{ height: '80%' }}>
          <Text
            weight={700}
            sx={{
              fontSize: '100px',
            }}
          >
            {getReadableNumeralCount(keywordsCount)}
          </Text>
        </Center>
      </Card>
    </Paper>
  );
};
