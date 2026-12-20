import { useMemo } from 'react';
import { rem, Box, Card, Skeleton } from '@mantine/core';

import { AreaChart } from '@app/ui-lib/components/AreaChart';
import { Error as ErrorUI } from '@app/ui-lib/components/Error';
import { TimeseriesDataPoint } from '@app/domains/Reply/Reply.api/getTimeseries';
import { FixedTimeframe } from '@app/domains/Analytics/Analytics.types/Timeframe';
import { generateTimeStamp } from '@app/domains/Analytics/Analytics.utils/generateTimestamp';

type ChartData = {
  xAxisLabels: string[];
  yAxisValues: number[];
};

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <Card
    p={rem(5)}
    radius="xl"
    sx={(t) => ({
      width: '100%',
      minHeight: '400px',
      background: t.colors.dark[8],
    })}
  >
    <Box
      p="xl"
      sx={(t) => ({
        height: '100%',
        minHeight: '400px',
        borderRadius: t.radius.xl,
        background: t.colors.dark[9],
      })}
    >
      {children}
    </Box>
  </Card>
);

export const GeneratedRepliesChart = ({
  timeframe,
  data,
}: {
  timeframe: FixedTimeframe;
  data: TimeseriesDataPoint[];
}) => {
  const chartData = useMemo(
    () =>
      data.reduce(
        (acc: ChartData, curr) => ({
          xAxisLabels: [...acc.xAxisLabels, generateTimeStamp(timeframe, curr.start)],
          yAxisValues: [...acc.yAxisValues, curr.replies],
        }),
        { xAxisLabels: [], yAxisValues: [] }
      ),
    [timeframe, data]
  );

  return (
    <Wrapper>
      <AreaChart
        title="Generated Replies"
        values={chartData.yAxisValues}
        labels={chartData.xAxisLabels}
      />
    </Wrapper>
  );
};

const Loading = () => {
  return (
    <Wrapper>
      {/* Title skeleton */}
      <Skeleton height={15} width="10%" mb="xl" radius="lg" mx="auto" opacity={0.5} />

      {/* Chart area skeleton */}
      <Skeleton height="90%" radius="lg" opacity={0.5} />
    </Wrapper>
  );
};

const Error = ({ retry }: { retry: () => void }) => {
  return (
    <Wrapper>
      <ErrorUI label="Error loading generated replies" retry={retry} />
    </Wrapper>
  );
};

GeneratedRepliesChart.Error = Error;
GeneratedRepliesChart.Loading = Loading;
