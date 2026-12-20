import React from 'react';
import { rem } from '@mantine/core';
import { AnimatePresence } from 'framer-motion';

import { LIST_VARIANT } from '@app/constants/motion';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { platforms } from '@app/domains/Mention/Mention.constants/platforms';
import { Mention, EnrichedMention } from '@app/domains/Mention/Mention.types/Mention';
import { BaseMentionItem } from '@app/domains/Mention/Mention.components/BaseMentionItem';

import { MentionRelevance } from './MentionRelevance';

type Platform = (typeof platforms)[number];

type Props = {
  platform: Platform;
  mentions: (Mention | EnrichedMention)[];
  handleMentionClick: (payload: { mention: Mention | EnrichedMention }) => void;
  onMarkAsRead?: (mention: Mention) => void;
  isMarkingAsRead?: boolean;
};

export const MentionItem = ({
  handleMentionClick,
  mentions,
  platform,
  onMarkAsRead,
  isMarkingAsRead,
}: Props) => {
  const renderMentionItem = (mention: Mention | EnrichedMention) => {
    const platformHasPreviewSupport =
      platform.type === 'x' || platform.type === 'bsky' || platform.type === 'facebook';

    return (
      <MotionBox key={mention.id} variants={LIST_VARIANT.child} exit="exit" layout>
        <BaseMentionItem
          mention={mention}
          actionLabel={'Reply'}
          platform={platform.type}
          onMarkAsRead={onMarkAsRead}
          isMarkingAsRead={isMarkingAsRead}
          showPreview={platformHasPreviewSupport}
          onClick={() => handleMentionClick({ mention })}
        />

        {'relevance' in mention && <MentionRelevance mention={mention} />}
      </MotionBox>
    );
  };

  return (
    <MotionStack
      spacing={rem(50)}
      initial="hidden"
      animate="visible"
      variants={LIST_VARIANT.parent}
    >
      <AnimatePresence mode="popLayout">{mentions.map(renderMentionItem)}</AnimatePresence>
    </MotionStack>
  );
};
