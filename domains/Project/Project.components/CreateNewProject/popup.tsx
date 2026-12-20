import { useState } from 'react';
import { Box, Center, ScrollArea, Space } from '@mantine/core';
import { useRouter } from 'next/router';
import { ROUTES } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { Popup } from '@app/ui-lib/components/Popup';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { WorkspaceSubscriptionTier } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';

import { Msg } from './types';
import { CreateNewProject } from './index';

type CreateNewProjectPopupProps = {
  isOpen: boolean;
  onClose: () => void;
  workspace: Workspace;
  maxKeywords: number;
  subscriptionTier?: WorkspaceSubscriptionTier;
};

const INITIAL_TITLE = 'New Project';
const INITIAL_DESCRIPTION =
  'Create a new project to start monitoring your keywords across online discussions';

export const CreateNewProjectPopup = ({
  isOpen,
  onClose,
  workspace,
  maxKeywords,
  subscriptionTier,
}: CreateNewProjectPopupProps) => {
  const router = useRouter();

  const [title, setTitle] = useState(INITIAL_TITLE);
  const [description, setDescription] = useState(INITIAL_DESCRIPTION);

  const onMsg = (msg: Msg) => {
    switch (msg.type) {
      case 'metadata_loaded':
        setTitle('Review project details');
        setDescription('Review and edit the suggested project details below');
        break;

      case 'loading_suggested_metadata':
        setTitle('Setting up your project ...');
        setDescription('Please wait while we load the suggested metadata');
        break;

      case 'project_created': {
        const mentionsPath = ROUTES.mentions
          .replace(':workspace', msg.payload.workspaceSlug)
          .replace(':project', msg.payload.projectSlug);

        onClose();
        router.push(mentionsPath);
        break;
      }

      default:
        return assertNever(msg);
    }
  };

  return (
    <Popup
      isOpen={isOpen}
      onClose={() => {
        setTitle(INITIAL_TITLE);
        setDescription(INITIAL_DESCRIPTION);
        onClose();
      }}
      closeOnClickOutside={false}
    >
      <Popup.Header truncate>{title}</Popup.Header>
      <Popup.Description>{description}</Popup.Description>

      <Popup.Body>
        <CreateNewProject
          workspace={workspace}
          onMsg={onMsg}
          maxKeywords={maxKeywords}
          subscriptionTier={subscriptionTier}
        />
      </Popup.Body>
    </Popup>
  );
};
