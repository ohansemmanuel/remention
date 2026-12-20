import { Stack, Text } from '@mantine/core';

import { Popup } from '@app/ui-lib/components/Popup';
import { Project } from '@app/domains/Project/Project.types/Project';
import { Mention } from '@app/domains/Mention/Mention.types/Mention';
import { SupportedDirectPostingSocialIntegration } from '@app/domains/Social/Social.types/SocialProvider';

import { OneClickReply } from './OneClickReply';

type OneClickReplyPopupProps = {
  isOpen: boolean;
  onClose: () => void;
  reply: string;
  activeProject: Project;
  activeMention: Mention;
  platform: SupportedDirectPostingSocialIntegration;
};

export const OneClickReplyPopup = ({
  isOpen,
  reply,
  onClose,
  platform,
  activeProject,
  activeMention,
}: OneClickReplyPopupProps) => {
  return (
    <Popup isOpen={isOpen} onClose={onClose}>
      <Popup.Header>Reply Mention</Popup.Header>
      <Popup.Description>Post reply from your connected social media account</Popup.Description>

      <Popup.Body mt="xl">
        <Stack spacing="md">
          <Text mb="xs">{reply}</Text>

          <OneClickReply
            reply={reply}
            platform={platform}
            onSuccess={onClose}
            activeProject={activeProject}
            activeMention={activeMention}
          />
        </Stack>
      </Popup.Body>
    </Popup>
  );
};
