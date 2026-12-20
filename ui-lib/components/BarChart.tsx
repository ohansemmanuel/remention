import { useMantineTheme } from '@mantine/core';
import { Bar as ReactChartBar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  TimeSeriesScale,
  CategoryScale,
  LinearScale,
  BarElement,
  TimeScale,
  Tooltip,
  Legend,
  Title,
} from 'chart.js';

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

const options = {
  plugins: {
    legend: {
      position: 'top' as const,
    },
    title: {
      display: false,
    },
  },
  responsive: true,
  maintainAspectRatio: false,
};

type Props = {
  title: string;
  values: number[];
  labels: string[];
};

export const BarChart = (props: Props) => {
  const theme = useMantineTheme();

  const data = {
    labels: props.labels,
    datasets: [
      {
        borderRadius: 15,
        data: props.values,
        label: props.title,
        maxBarThickness: 73,
        backgroundColor: theme.colors.green[6],
        hoverBackgroundColor: theme.colors.green[6],
      },
    ],
  };

  return <ReactChartBar {...props} options={options} data={data} />;
};
