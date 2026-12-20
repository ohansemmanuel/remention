import React from 'react';

import { assertNever } from '@app/utils/assertNever';
import { Error as ErrorUI } from '@app/ui-lib/components/Error';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { useApp } from '@app/ui-lib/contexts/AppContext';
import { useProjectConnectedProviders } from '@app/domains/Social/Social.hooks/useProjectConnectedProviders';

import { PostReplyNodeContent } from './PostReplyNodeContent';
import { PostReplyNodeMenu } from './PostReplyNodeMenu';
import { PostReplyData } from './types';

type Props = {
  id: string;
  data: PostReplyData;
  hovered: boolean;
  selected: boolean;
  updateNodeData: (nodeId: string, newData: PostReplyData) => void;
  deleteNode: (nodeId: string) => void;
};

export const PostReplyNodeDataLoader = ({
  id,
  data,
  hovered,
  selected = false,
  updateNodeData,
  deleteNode,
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
          <PostReplyNodeContent.Loading />
        </FadeIn>
      );

    case 'error':
      return (
        <FadeIn key={connectedProvidersQuery.status}>
          <ErrorUI.Small
            label="Error loading connected accounts"
            retry={connectedProvidersQuery.refetch}
          />
        </FadeIn>
      );

    case 'success': {
      const selectedAccount = data.connectedAccountId
        ? connectedProvidersQuery.data.data[0].find(
            (account) => account.platformUserId === data.connectedAccountId
          )
        : undefined;

      return (
        <FadeIn key={connectedProvidersQuery.status}>
          <PostReplyNodeMenu
            id={id}
            data={data}
            selected={selected}
            deleteNode={deleteNode}
            updateNodeData={updateNodeData}
            show={(hovered || selected) && !isProcessingNode}
            connectedAccounts={connectedProvidersQuery.data.data[0]}
          />

          <PostReplyNodeContent
            data={data}
            selectedAccountName={selectedAccount?.platformUserName}
          />
        </FadeIn>
      );
    }

    default:
      return assertNever(connectedProvidersQuery);
  }
};
