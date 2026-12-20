import React from 'react';
import { Box, Group, rem } from '@mantine/core';

import { EngagementStat } from './EngagementStat';
import { Mention, MentionWithDataEnrichment } from '../Mention.types/Mention';
import { NormalizedEngagement, getMentionEngagement } from '../Mention.utils/getMentionEngagement';

type Props = {
  mention: MentionWithDataEnrichment | Mention;
};

const metricKeys: (keyof NormalizedEngagement)[] = [
  'likes',
  'comments',
  'shares',
  'views',
  'upvotes',
  'postKarma',
];

export const MentionEngagement = ({ mention }: Props) => {
  const metrics = getMentionEngagement(mention);

  const hasAnyMetric = metricKeys.some((key) => metrics[key] !== null);

  if (!hasAnyMetric) {
    return null;
  }

  return (
    <Group spacing={rem(6)} align="center" position="center" noWrap>
      {metricKeys.map((key) => {
        const value = metrics[key];

        if (value === null) {
          return null;
        }

        return <EngagementStat key={key} label={key} count={value} />;
      })}
    </Group>
  );
};
