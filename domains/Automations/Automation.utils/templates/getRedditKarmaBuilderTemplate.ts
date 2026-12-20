import { SUBREDDIT_PROMPTS } from '../../Automations.components/Nodes/GenerateOrModifyTextNode/constants';
import { KARMA_FRIENDLY_SUBREDDITS_NODE_LABELS } from '../../Automation.constants/karmaBuilderNodeLabels';

import { getNewAutomationNodeId } from '../getNewAutomationNodeId';

export const getRedditKarmaBuilderTemplate = () => {
  const triggerId = getNewAutomationNodeId('trigger');
  const guardrailId = getNewAutomationNodeId('action');
  const generateTextId = getNewAutomationNodeId('action');
  const humaniserId = getNewAutomationNodeId('action');
  const postReplyId = getNewAutomationNodeId('action');

  return {
    nodes: [
      {
        type: 'trigger',
        position: {
          x: 475.29896240208814,
          y: 484.2750134155035,
        },
        data: {
          mode: 'standard',
          subreddit: 'Advice',
          variant: 'new_subreddit_post',
          label: KARMA_FRIENDLY_SUBREDDITS_NODE_LABELS.trigger,
        },
        id: triggerId,
        measured: {
          width: 422,
          height: 153,
        },
        selected: false,
        dragging: false,
      },
      {
        type: 'action',
        position: {
          x: 935.1141729848003,
          y: 549.0562353654125,
        },
        data: {
          variant: 'guardrail',
          prompt: 'The post must NOT be about politics, love, sex or romantic relationship',
          label: KARMA_FRIENDLY_SUBREDDITS_NODE_LABELS.moderator,
        },
        id: guardrailId,
        measured: {
          width: 397,
          height: 360,
        },
        selected: false,
        dragging: false,
      },
      {
        type: 'action',
        position: {
          x: 1391.8438956089826,
          y: 552.6806668580552,
        },
        data: {
          temperature: 0.7,
          selectedTone: 'neutral',
          webSearchEnabled: true,
          variant: 'generate_or_modify_text',
          prompt: SUBREDDIT_PROMPTS.advice.prompt,
          systemPrompt: SUBREDDIT_PROMPTS.advice.systemPrompt,
          label: KARMA_FRIENDLY_SUBREDDITS_NODE_LABELS.commenter,
        },
        id: generateTextId,
        measured: {
          width: 399,
          height: 357,
        },
        selected: false,
        dragging: false,
      },
      {
        type: 'action',
        position: {
          x: 1855.5826608360119,
          y: 560.4615186236094,
        },
        data: {
          variant: 'humaniser',
          mode: 'manual',
          manualOptions: {
            removeEmojis: true,
            lowercaseAbbreviations: true,
            removeNeedlessPunctuation: true,
          },
          label: 'Humaniser',
        },
        id: humaniserId,
        measured: {
          width: 380,
          height: 200,
        },
        selected: false,
        dragging: false,
      },
      {
        type: 'action',
        position: {
          x: 2360.421866001224,
          y: 605.6474538176993,
        },
        data: {
          platform: null,
          replyWindow: 30,
          variant: 'post_reply',
          connectedAccountId: null,
          label: KARMA_FRIENDLY_SUBREDDITS_NODE_LABELS.poster,
        },
        id: postReplyId,
        measured: {
          width: 445,
          height: 153,
        },
        selected: false,
        dragging: false,
      },
    ],
    edges: [
      {
        style: {
          stroke: '#4c6ef5',
          strokeWidth: 2,
        },
        animated: true,
        type: 'default',
        source: triggerId,
        target: guardrailId,
        id: `xy-edge__${triggerId}-${guardrailId}`,
      },
      {
        style: {
          stroke: '#4c6ef5',
          strokeWidth: 2,
        },
        animated: true,
        type: 'default',
        source: guardrailId,
        target: generateTextId,
        id: `xy-edge__${guardrailId}-${generateTextId}`,
      },
      {
        style: {
          stroke: '#4c6ef5',
          strokeWidth: 2,
        },
        animated: true,
        type: 'default',
        source: generateTextId,
        target: humaniserId,
        id: `xy-edge__${generateTextId}-${humaniserId}`,
      },
      {
        style: {
          stroke: '#4c6ef5',
          strokeWidth: 2,
        },
        animated: true,
        type: 'default',
        source: humaniserId,
        target: postReplyId,
        id: `xy-edge__${humaniserId}-${postReplyId}`,
      },
    ],
  };
};
