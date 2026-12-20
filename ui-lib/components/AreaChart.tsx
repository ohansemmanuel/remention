import { useMantineTheme } from '@mantine/core';
import { Line as ReactChartLine } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  TimeSeriesScale,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  TimeScale,
  Tooltip,
  Legend,
  Title,
  Filler,
} from 'chart.js';

ChartJS.register(
  TimeSeriesScale,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  TimeScale,
  Legend,
  Tooltip,
  Title,
  Filler
);

const options = {
  plugins: {
    legend: {
      display: false,
      position: 'top' as const,
    },
    title: {
      display: true,
      text: '',
      position: 'top' as const,
    },
  },
  responsive: true,
  maintainAspectRatio: false,
  scales: {
    y: {
      beginAtZero: true,
    },
  },
};

type Props = {
  title: string;
  values: number[];
  labels: string[];
};

export const AreaChart = (props: Props) => {
  const theme = useMantineTheme();

  const data = {
    labels: props.labels,
    datasets: [
      {
        fill: true,
        tension: 0.4,
        pointRadius: 3,
        borderWidth: 2,
        data: props.values,
        label: props.title,
        pointHoverRadius: 5,
        pointHoverBorderWidth: 2,
        borderColor: theme.colors.pink[7],
        pointHoverBorderColor: theme.white,
        pointBackgroundColor: theme.colors.pink[7],
        backgroundColor: `${theme.colors.pink[7]}33`,
        pointHoverBackgroundColor: theme.colors.pink[7],
      },
    ],
  };

  return (
    <ReactChartLine
      {...props}
      // Override the default options to set the title
      options={{
        ...options,
        plugins: {
          ...options.plugins,
          title: {
            ...options.plugins.title,
            text: props.title,
            color: theme.colors.gray[4],
          },
        },
      }}
      data={data}
    />
  );
};
