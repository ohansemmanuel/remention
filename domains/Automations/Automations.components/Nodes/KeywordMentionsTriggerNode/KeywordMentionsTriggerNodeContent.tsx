import React from 'react';
import { titleCase } from 'title-case';
import { Avatar, Box, Tooltip, Group, Stack, Text, Skeleton } from '@mantine/core';

import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { LIST_VARIANT } from '@app/constants/motion';
import { MotionGroup } from '@app/ui-lib/components/MotionGroup';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { Keyword } from '@app/domains/Keyword/Keyword.types/Keyword';
import { PlatformAvatar } from '@app/domains/Mention/Mention.components/PlatformAvatar';
import { MentionRelevanceBadge } from '@app/domains/Mention/Mention.components/MentionRelevance';

import { KeywordMentionsTriggerData, Relevance, RelevanceSelection } from './types';

type Props = {
  data: KeywordMentionsTriggerData;
  keywords: Keyword[];
};

const Loading = () => (
  <Stack w="100%">
    <Group position="apart">
      <Skeleton w={100} h={15} />
      <Skeleton w={15} h={15} radius="xl" />
    </Group>

    <Group position="apart">
      <Skeleton w={100} h={15} />
      <Skeleton w={100} h={15} />
    </Group>

    <Group position="apart">
      <Skeleton w={100} h={15} />
      <Skeleton w={100} h={15} />
    </Group>
  </Stack>
);

const getRelevanceArray = (relevance: RelevanceSelection): Relevance[] => {
  if (Array.isArray(relevance)) {
    return relevance;
  }
  return [relevance];
};

const formatRelevanceText = (relevanceArray: Relevance[]): string => {
  if (relevanceArray.length === 1) {
    return titleCase(relevanceArray[0]);
  }

  if (relevanceArray.length === 2) {
    return relevanceArray.map((r) => titleCase(r)).join(' & ');
  }

  if (relevanceArray.length === 3) {
    return 'All ratings';
  }

  return relevanceArray.map((r) => titleCase(r)).join(', ');
};

export const KeywordMentionsTriggerNodeContent = ({ data, keywords }: Props) => {
  const relevanceArray = getRelevanceArray(data.relevance);
  const keyword = keywords.find((kw) => kw.id === data.keyword);

  return (
    <MotionStack w="100%" variants={LIST_VARIANT.parent} initial="hidden" animate="visible">
      <MotionGroup variants={LIST_VARIANT.child}>
        <Text mr="auto" color="dimmed" size="sm">
          Platform
        </Text>

        <Avatar.Group spacing="xs">
          {data.activePlatforms.length === 0 ? (
            <Text size="sm" color="red.5" italic>
              Select a platform
            </Text>
          ) : (
            <>
              {data.activePlatforms.slice(0, 4).map((platform) => (
                <PlatformAvatar key={platform} platform={platform as any} size="sm" />
              ))}
              {data.activePlatforms.length > 4 && (
                <Avatar size="sm">+{data.activePlatforms.length - 4}</Avatar>
              )}
            </>
          )}
        </Avatar.Group>
      </MotionGroup>

      <MotionGroup variants={LIST_VARIANT.child}>
        <Text color="dimmed" size="sm">
          Relevance
        </Text>
        <Box ml="auto" mih={25}>
          <FadeIn key={JSON.stringify(relevanceArray)}>
            {relevanceArray.length === 0 ? (
              <Text size="sm" color="red.5" italic>
                Select relevance
              </Text>
            ) : (
              <Group spacing="xs">
                <MentionRelevanceBadge rating={relevanceArray[0]} />
                {relevanceArray.length > 1 && (
                  <Tooltip label={formatRelevanceText(relevanceArray)} color="dark.5" withArrow>
                    <Text size="xs" color="pink.5" fw={700}>
                      +{relevanceArray.length - 1}
                    </Text>
                  </Tooltip>
                )}
              </Group>
            )}
          </FadeIn>
        </Box>
      </MotionGroup>

      <MotionGroup variants={LIST_VARIANT.child}>
        <Text color="dimmed" mr="auto" size="sm">
          Keyword
        </Text>

        {keyword ? (
          <Tooltip label={keyword.value} disabled={keyword.value.length <= 25} color="dark.5">
            <Text size="sm">
              {keyword.value.length > 25
                ? titleCase(`${keyword.value.substring(0, 25)}...`)
                : titleCase(keyword.value)}
            </Text>
          </Tooltip>
        ) : (
          <Text color="red.5" italic size="sm">
            Select a keyword
          </Text>
        )}
      </MotionGroup>
    </MotionStack>
  );
};

KeywordMentionsTriggerNodeContent.Loading = Loading;
