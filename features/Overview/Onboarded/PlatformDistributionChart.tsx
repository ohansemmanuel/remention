import {
  Title,
  Legend,
  Tooltip,
  TimeScale,
  BarElement,
  LinearScale,
  CategoryScale,
  TimeSeriesScale,
  Chart as ChartJS,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { titleCase } from 'title-case';
import { Card, useMantineTheme, Center, rem } from '@mantine/core';

import { TimeseriesDataPoint } from '@app/domains/Reply/Reply.api/getTimeseries';
import { FixedTimeframe } from '@app/domains/Analytics/Analytics.types/Timeframe';

ChartJS.register(
  TimeSeriesScale,
  CategoryScale,
  LinearScale,
  BarElement,
  TimeScale,
  Legend,
  Tooltip,
  Title
);

export const PlatformDistributionChart = ({
  data,
}: {
  timeframe: FixedTimeframe;
  data: TimeseriesDataPoint[];
}) => {
  const theme = useMantineTheme();

  // Define platform color mapping
  const platformColors: Record<string, string> = {
    X: theme.colors.blue[6],
    Twitter: theme.colors.blue[6],
    Reddit: theme.colors.red[6],
    Linkedin: theme.colors.cyan[9],
    Threads: theme.colors.dark[6],
    Bsky: theme.colors.indigo[6],
  };

  // Aggregate platform counts
  const platformCounts = data.reduce((acc, point) => {
    point.platforms.forEach((platform) => {
      acc[titleCase(platform)] = (acc[titleCase(platform)] || 0) + 1;
    });
    return acc;
  }, {} as Record<string, number>);

  const chartData = {
    labels: Object.keys(platformCounts),
    datasets: [
      {
        label: 'Replies by Platform',
        borderRadius: 15,
        barThickness: 40,
        data: Object.values(platformCounts),
        backgroundColor: Object.keys(platformCounts).map(
          (platform) => platformColors[platform] || theme.colors.gray[6]
        ),
      },
    ],
  };

  return (
    <Card p={rem(5)} radius="xl" sx={(t) => ({ background: t.colors.dark[8] })}>
      <Center
        p="xl"
        sx={(t) => ({
          minHeight: '400px',
          borderRadius: t.radius.xl,
          background: t.colors.dark[9],
        })}
      >
        <Bar
          data={chartData}
          options={{
            responsive: true,
            plugins: {
              title: {
                display: true,
                text: 'Platform Distribution',
                color: theme.colors.gray[4],
              },
              legend: {
                display: false,
              },
            },
          }}
        />
      </Center>
    </Card>
  );
};
