import { useState } from 'react';
import { useQuery } from 'react-query';
import { AnimatePresence } from 'framer-motion';
import { AlertTriangle } from 'tabler-icons-react';
import { Box, Group, SegmentedControl, Space, Grid } from '@mantine/core';

import { assertNever } from '@app/utils/assertNever';
import { Item } from '@app/ui-lib/components/Item';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { FIXED_TIMEFRAMES } from '@app/domains/Analytics/Analytics.constants/timeframe';
import { FixedTimeframe, Timeframe } from '@app/domains/Analytics/Analytics.types/Timeframe';
import { getTimeseries, getTimeseriesQueryKey } from '@app/domains/Reply/Reply.api/getTimeseries';
import { FeatureNotConfigured } from '@app/domains/Features/Features.components/FeatureNotConfigured';

import { GeneratedRepliesChart } from './GeneratedRepliesChart';
import { MonitoredKeywordsCard } from './MonitoredKeywordsCard';
import { KeywordMatchesChart } from './KeywordMatchesChart';
import { EngagementMetricsChart } from './EngagementMetricsChart';
import { PlatformDistributionChart } from './PlatformDistributionChart';

const FIXED_TIMEFRAMES_DATA = FIXED_TIMEFRAMES.map((timeframe) => ({
  label: timeframe,
  value: timeframe,
}));

export const StatsOverview = ({
  keywordsCount,
  projectId,
}: {
  keywordsCount: number;
  projectId: string;
}) => {
  const [timeframe, setTimeframe] = useState<Timeframe>({ type: 'fixed', value: '30d' });
  const { isEnabled, isLoading: isLoadingFeatureFlags } = useFeatureFlags();
  const isReplyAnalyticsEnabled = isEnabled('replyAnalytics');

  const timeseriesQuery = useQuery(
    getTimeseriesQueryKey({
      timeframe: timeframe.type === 'fixed' ? timeframe.value : '30d',
      projectId,
    }),
    () =>
      getTimeseries({
        timeframe: timeframe.type === 'fixed' ? timeframe.value : '30d',
        projectId,
      }),
    {
      // Wait for the flags so a server without Tinybird never calls it
      enabled: isReplyAnalyticsEnabled && !isLoadingFeatureFlags,
      refetchOnWindowFocus: false,
      initialData: {
        type: 'success',
        data: [],
      },
    }
  );

  if (!isReplyAnalyticsEnabled) {
    return (
      <Grid>
        <Grid.Col span={12}>
          <FeatureNotConfigured feature="replyAnalytics" />
        </Grid.Col>

        <Grid.Col md={6}>
          <MonitoredKeywordsCard keywordsCount={keywordsCount} />
        </Grid.Col>
      </Grid>
    );
  }

  return (
    <Box>
      <Group mb="sm">
        <SegmentedControl
          size="sm"
          radius="xl"
          data={FIXED_TIMEFRAMES_DATA}
          value={timeframe.type === 'fixed' ? timeframe.value : 'custom'}
          onChange={(value) => {
            setTimeframe(
              value === 'custom'
                ? { type: 'custom', value: { start: '', end: '' } }
                : { type: 'fixed', value: value as FixedTimeframe }
            );
          }}
        />
      </Group>

      <AnimatePresence>
        {timeseriesQuery.status === 'success' &&
          !timeseriesQuery.isRefetching &&
          timeseriesQuery.data.data.length === 0 && (
            <FadeIn>
              <Item>
                <Item.Avatar color="indigo">
                  <AlertTriangle />
                </Item.Avatar>
                <Item.Content>
                  <Item.Title>No replies in selected time period</Item.Title>
                  <Item.Description>
                    You have no replies for the selected time period. That&apos;s OK. Try a
                    different time period or check back later
                  </Item.Description>
                </Item.Content>
              </Item>
              <Space h="sm" />
            </FadeIn>
          )}
      </AnimatePresence>

      <Grid>
        <Grid.Col span={12}>
          {(() => {
            switch (timeseriesQuery.status) {
              case 'loading':
              case 'idle':
                return <GeneratedRepliesChart.Loading />;

              case 'error':
                return <GeneratedRepliesChart.Error retry={() => timeseriesQuery.refetch()} />;

              case 'success':
                return (
                  <GeneratedRepliesChart
                    timeframe={timeframe.type === 'fixed' ? timeframe.value : '30d'}
                    data={timeseriesQuery.data.data}
                  />
                );
              default:
                return assertNever(timeseriesQuery);
            }
          })()}
        </Grid.Col>

        <Grid.Col md={6}>
          {timeseriesQuery.status === 'success' && (
            <KeywordMatchesChart
              timeframe={timeframe.type === 'fixed' ? timeframe.value : '30d'}
              data={timeseriesQuery.data.data}
            />
          )}
        </Grid.Col>

        <Grid.Col md={6}>
          <MonitoredKeywordsCard keywordsCount={keywordsCount} />
        </Grid.Col>

        <Grid.Col md={6}>
          {timeseriesQuery.status === 'success' && (
            <EngagementMetricsChart
              timeframe={timeframe.type === 'fixed' ? timeframe.value : '30d'}
              data={timeseriesQuery.data.data}
            />
          )}
        </Grid.Col>

        <Grid.Col md={6}>
          {timeseriesQuery.status === 'success' && (
            <PlatformDistributionChart
              timeframe={timeframe.type === 'fixed' ? timeframe.value : '30d'}
              data={timeseriesQuery.data.data}
            />
          )}
        </Grid.Col>
      </Grid>
    </Box>
  );
};
