import dedent from 'dedent';
import { NATURAL_REPLY } from '../../Automations.components/Nodes/GenerateOrModifyTextNode/constants';

import { getNewAutomationNodeId } from '../getNewAutomationNodeId';

export const getAutoKeywordResponderTemplate = () => {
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
          x: 447.29896240208814,
          y: 464.2750134155035,
        },
        data: {
          keyword: null,
          relevance: 'high',
          variant: 'keyword_mentions',
          label: 'Keyword Trigger',
          activePlatforms: ['x'],
        },
        id: triggerId,
        measured: {
          width: 260,
          height: 404,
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
          prompt:
            'The mention must be a genuine opportunity to provide value and not spam or promotional content',
          label: 'Content Filter',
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
          temperature: 0.4,
          selectedTone: 'neutral',
          webSearchEnabled: true,
          variant: 'generate_or_modify_text',
          prompt: dedent`Generate an authentic, contextual response to the given post in 180 characters or less. Your priority is adding value to the conversation.
            
          Do not include any introductory or filler sentences. Begin your response directly any extra lead-in text.

          Do not end your reply with statements like "I hope this helps" or "I hope this was helpful" or "Good luck!". 
            
          Simply add value to the conversation.`,
          systemPrompt: NATURAL_REPLY.systemPrompt,
          label: 'Reply Generator',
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
          label: 'Auto Responder',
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
