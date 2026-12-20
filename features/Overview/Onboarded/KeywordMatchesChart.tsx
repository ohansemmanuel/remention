import { Doughnut } from 'react-chartjs-2';
import { Card, Center, useMantineTheme, rem } from '@mantine/core';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';

import { TimeseriesDataPoint } from '@app/domains/Reply/Reply.api/getTimeseries';
import { FixedTimeframe } from '@app/domains/Analytics/Analytics.types/Timeframe';

ChartJS.register(ArcElement, Tooltip, Legend);

export const KeywordMatchesChart = ({
  data,
}: {
  timeframe: FixedTimeframe;
  data: TimeseriesDataPoint[];
}) => {
  const theme = useMantineTheme();

  // Aggregate keyword matches
  const keywordCounts = data.reduce((acc, point) => {
    point.keywords_matched.forEach((keyword) => {
      acc[keyword] = (acc[keyword] || 0) + 1;
    });
    return acc;
  }, {} as Record<string, number>);

  const chartData = {
    labels: Object.keys(keywordCounts),
    datasets: [
      {
        borderWidth: 0,
        data: Object.values(keywordCounts),
        backgroundColor: [
          theme.colors.pink[7], // Pink
          theme.colors.indigo[7], // Indigo
          theme.colors.green[7], // Green
          theme.colors.orange[7], // Orange
          theme.colors.cyan[7], // Cyan
        ],
      },
    ],
  };

  return (
    <Card p={rem(5)} radius="xl" sx={(t) => ({ background: t.colors.dark[8] })}>
      <Center
        p="xl"
        sx={(t) => ({
          height: '300px',
          borderRadius: t.radius.xl,
          background: t.colors.dark[9],
        })}
      >
        <Doughnut
          data={chartData}
          options={{
            responsive: true,
            plugins: {
              title: {
                display: true,
                text: 'Keyword Matches',
                color: theme.colors.gray[4],
              },
            },
          }}
        />
      </Center>
    </Card>
  );
};
