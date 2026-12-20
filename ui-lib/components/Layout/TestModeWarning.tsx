import React from 'react';
import { useDisclosure } from '@mantine/hooks';
import { Group, Text, Stack, Button, ScrollArea } from '@mantine/core';
import { AlertCircle, Mail, Robot, Users } from 'tabler-icons-react';

import { useLoggedInUser } from '@app/domains/User/User.hooks/useLoggedInUser';

import { Popup } from '../Popup';
import { Item } from '../Item';
import { FadeIn } from '../FadeIn';
import { ItemGroup } from '../ItemGroup';

export const TestModeWarning = ({ d }: { d: boolean }) => {
  const [hintPopupOpen, { open, close }] = useDisclosure();
  const user = useLoggedInUser();

  if (!d) return null;

  return (
    <>
      <FadeIn>
        <Group
          py={2}
          px="xl"
          spacing="4px"
          onClick={open}
          position="center"
          sx={(t) => ({
            top: '0',
            zIndex: 2,
            right: '0',
            left: '0',
            ':hover': {
              opacity: 0.9,
              cursor: 'pointer',
            },
            ':active': {
              opacity: 1,
            },
            color: 'white',
            position: 'absolute',
            background: t.colors.red[8],
            borderTopLeftRadius: t.radius.lg,
            borderTopRightRadius: t.radius.lg,
          })}
        >
          <Group spacing={0} mx="auto">
            <Text size="sm" mt="-1px" mr={3} fw={500}>
              You're now in test mode.{' '}
              <Text component="span" size="sm" ml={2} fs="italic">
                Learn more
              </Text>
            </Text>
            <AlertCircle size={15} color="white" />
          </Group>
        </Group>
      </FadeIn>

      <Popup isOpen={hintPopupOpen} onClose={close}>
        <Popup.Header withoutFormatting>What is Test mode?</Popup.Header>
        <Popup.Description>
          Test mode allows you to test ALL core Remention features without affecting your real email
          subscribers. Turn on test mode and use Remention as you normally would.
        </Popup.Description>

        <Popup.Body>
          <Stack align="center" mt="lg">
            <ScrollArea h={400} type="hover">
              <ItemGroup title="What to expect">
                <Item>
                  <Item.Avatar>
                    <Users size={20} />
                  </Item.Avatar>
                  <Item.Content>
                    <Item.Title>No confirmation email</Item.Title>
                    <Item.Description>
                      Subscriber confirmation emails are not sent in test mode.
                    </Item.Description>
                  </Item.Content>
                </Item>

                <Item>
                  <Item.Avatar>
                    <Mail size={20} />
                  </Item.Avatar>
                  <Item.Content>
                    <Item.Title>Single broadcast recipient</Item.Title>
                    <Item.Description>
                      Broadcasts sent in test mode are only sent to your email address:{' '}
                      <Text component="span" color="green" fw={700}>
                        {user.email}
                      </Text>
                    </Item.Description>
                  </Item.Content>
                </Item>

                <Item>
                  <Item.Avatar>
                    <Robot size={20} />
                  </Item.Avatar>
                  <Item.Content>
                    <Item.Title>Dummy automations</Item.Title>
                    <Item.Description>
                      Automations will never trigger emails to subscribers.
                    </Item.Description>
                  </Item.Content>
                </Item>

                <Item>
                  <Item.Avatar>
                    <Users size={20} />
                  </Item.Avatar>
                  <Item.Content>
                    <Item.Title>Limited migrations</Item.Title>
                    <Item.Description>
                      Subscriber migrations in test mode are limited to ~50 subscribers.
                    </Item.Description>
                  </Item.Content>
                </Item>
              </ItemGroup>
            </ScrollArea>

            <Button fullWidth onClick={close} mt="xl">
              Got it
            </Button>
          </Stack>
        </Popup.Body>
      </Popup>
    </>
  );
};
