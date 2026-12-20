import {
  Title,
  Tooltip,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  CategoryScale,
  Chart as ChartJS,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { Card, rem, useMantineTheme, Center } from '@mantine/core';

import { TimeseriesDataPoint } from '@app/domains/Reply/Reply.api/getTimeseries';
import { FixedTimeframe } from '@app/domains/Analytics/Analytics.types/Timeframe';
import { generateTimeStamp } from '@app/domains/Analytics/Analytics.utils/generateTimestamp';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

export const EngagementMetricsChart = ({
  timeframe,
  data,
}: {
  timeframe: FixedTimeframe;
  data: TimeseriesDataPoint[];
}) => {
  const theme = useMantineTheme();

  const chartData = {
    labels: data.map((point) => generateTimeStamp(timeframe, point.start)),
    datasets: [
      {
        tension: 0.4,
        fill: true,
        label: 'Replied Posts',
        borderColor: theme.colors.indigo[6],
        data: data.map((point) => point.unique_posts),
        backgroundColor: `${theme.colors.indigo[6]}33`,
      },
      {
        fill: true,
        tension: 0.4,
        label: 'Workspace Users',
        borderColor: theme.colors.teal[6],
        backgroundColor: `${theme.colors.teal[6]}33`,
        data: data.map((point) => point.unique_users),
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
        <Line
          data={chartData}
          options={{
            responsive: true,
            plugins: {
              title: {
                display: true,
                text: 'Engagement Metrics',
                color: theme.colors.gray[4],
              },
              legend: {
                position: 'top',
              },
            },
          }}
        />
      </Center>
    </Card>
  );
};
