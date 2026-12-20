import { UIMessage } from 'ai';
import { Box, Group, Stack } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';

import { EmailAvatar } from '@app/ui-lib/components/EmailAvatar';
import { useLoggedInUser } from '@app/domains/User/User.hooks/useLoggedInUser';

import { MessageText } from './MessageText';

type Props = {
  message: UIMessage;
};

export const UserChatMessage = ({ message }: Props) => {
  const largeScreen = useMediaQuery('(min-width: 100em)');
  const { email: userEmail, name: userName } = useLoggedInUser();

  return (
    <Group
      noWrap
      ml="auto"
      spacing="sm"
      align="flex-end"
      position="right"
      w={largeScreen ? '50%' : '65%'}
    >
      <Stack spacing="xs">
        {message.parts.map((message, index) => {
          switch (message.type) {
            case 'text':
              return <MessageText role="user" text={message.text} key={index} />;

            default:
              return null;
          }
        })}
      </Stack>

      <Box pb={2}>
        <EmailAvatar email={userEmail} size={25} radius="50%" label={userName[0]} />
      </Box>
    </Group>
  );
};
