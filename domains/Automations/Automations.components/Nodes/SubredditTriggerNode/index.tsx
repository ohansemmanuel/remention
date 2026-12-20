import { useHover } from '@mantine/hooks';
import { Box, rem, Space } from '@mantine/core';
import { IconBrandReddit } from '@tabler/icons-react';

import { platformColors } from '@app/domains/Mention/Mention.constants/platforms';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { FeatureNotConfigured } from '@app/domains/Features/Features.components/FeatureNotConfigured';

import { RunState } from '../RunState';
import { NodeContainer } from '../NodeContainer';

import { SubredditTriggerData } from './types';
import { SubredditTriggerNodeContent } from './SubredditTriggerNodeContent';

type SubredditTriggerNodeProps = {
  id: string;
  selected: boolean;
  data: SubredditTriggerData;
  deleteNode: (nodeId: string) => void;
  updateNodeData: (nodeId: string, newData: SubredditTriggerData) => void;
};

export const SubredditTriggerNode = ({
  id,
  data,
  selected,
  deleteNode,
  updateNodeData,
}: SubredditTriggerNodeProps) => {
  const { hovered, ref } = useHover();
  const { isEnabled } = useFeatureFlags();

  return (
    <>
      <Box
        opacity={data.runState?.status === 'paused' ? 0.5 : 1}
        sx={{
          transition: 'opacity 300ms ease-in',
        }}
      >
        <NodeContainer
          ref={ref}
          label={data.label}
          hovered={hovered}
          selected={selected}
          title="New Reddit Post"
          leftHandleStyles={{
            left: 16,
          }}
          rightHandleStyles={{
            right: 16,
          }}
          loading={data.runState?.status === 'loading'}
          description="Triggered when a new post is created in the subreddit"
          avatar={<IconBrandReddit size={rem(30)} color={platformColors.reddit} />}
        >
          {!isEnabled('redditApi') && (
            <Box mb="sm">
              <FeatureNotConfigured feature="redditApi" variant="inline" />
            </Box>
          )}

          <SubredditTriggerNodeContent
            id={id}
            data={data}
            selected={selected}
            deleteNode={deleteNode}
            parentHovered={hovered}
            updateNodeData={updateNodeData}
          />
        </NodeContainer>
      </Box>

      <Space h="sm" />

      <RunState data={data} nodeId={id} />
    </>
  );
};
