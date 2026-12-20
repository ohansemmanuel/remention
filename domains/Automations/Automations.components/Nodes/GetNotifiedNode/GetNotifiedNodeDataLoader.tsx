import React from 'react';

import { assertNever } from '@app/utils/assertNever';
import { Error as ErrorUI } from '@app/ui-lib/components/Error';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { useApp } from '@app/ui-lib/contexts/AppContext';
import { useProjectConnectedProviders } from '@app/domains/Social/Social.hooks/useProjectConnectedProviders';

import { GetNotifiedNodeMenu } from './GetNotifiedNodeMenu';
import { GetNotifiedData } from './types';
import { GetNotifiedNodeContent } from './GetNotifiedNodeContent';

type Props = {
  id: string;
  selected: boolean;
  hovered: boolean;
  data: GetNotifiedData;
  deleteNode: (nodeId: string) => void;
  updateNodeData: (nodeId: string, newData: GetNotifiedData) => void;
};

export const GetNotifiedNodeDataLoader = ({
  id,
  data,
  hovered,
  selected,
  deleteNode,
  updateNodeData,
}: Props) => {
  const { currentProject } = useApp();

  const isProcessingNode =
    data.runState?.status === 'loading' || data.runState?.status === 'paused';

  if (!currentProject) {
    throw new Error('Current project does not exist. Invalid user state - onboarding or otherwise');
  }

  const connectedProvidersQuery = useProjectConnectedProviders(currentProject.id);

  switch (connectedProvidersQuery.status) {
    case 'loading':
    case 'idle':
      return (
        <FadeIn key={connectedProvidersQuery.status}>
          <GetNotifiedNodeContent.Loading />
        </FadeIn>
      );

    case 'error':
      return (
        <FadeIn key={connectedProvidersQuery.status}>
          <ErrorUI.Small
            label="Error loading connected channels"
            retry={connectedProvidersQuery.refetch}
          />
        </FadeIn>
      );

    case 'success': {
      const selectedChannel = data.connectedAccountId
        ? connectedProvidersQuery.data.data[1].find(
            (account) => account.platformUserId === data.connectedAccountId
          )
        : undefined;

      return (
        <FadeIn key={connectedProvidersQuery.status}>
          <GetNotifiedNodeMenu
            id={id}
            data={data}
            selected={selected}
            deleteNode={deleteNode}
            updateNodeData={updateNodeData}
            show={(hovered || selected) && !isProcessingNode}
            connectedAccounts={connectedProvidersQuery.data.data[1]}
          />

          <GetNotifiedNodeContent
            data={data}
            selectedChannelName={selectedChannel?.platformUserName}
          />
        </FadeIn>
      );
    }

    default:
      return assertNever(connectedProvidersQuery);
  }
};
