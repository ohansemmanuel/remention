import { getNewAutomationNodeId } from '../getNewAutomationNodeId';

export const getPostToDiscordTemplate = () => {
  const triggerId = getNewAutomationNodeId('trigger');
  const getNotifiedId = getNewAutomationNodeId('action');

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
          label: 'Trigger',
          activePlatforms: ['reddit'],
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
          x: 1003.1141729848003,
          y: 499.0562353654125,
        },
        data: {
          variant: 'get_notified',
          platform: 'discord',
          connectedAccountId: null,
          label: 'Notifier',
        },
        id: getNotifiedId,
        measured: {
          width: 177,
          height: 443,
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
        target: getNotifiedId,
        id: `xy-edge__${triggerId}-${getNotifiedId}`,
      },
    ],
  };
};
