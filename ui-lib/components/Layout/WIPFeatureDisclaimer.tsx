import React from 'react';
import { BrandDiscord } from 'tabler-icons-react';
import { useDisclosure } from '@mantine/hooks';
import { Group, Text, Stack, Button } from '@mantine/core';

import { DISCORD_INVITE_LINK } from '@app/constants/brand';

import { FadeIn } from '../FadeIn';
import { Popup } from '../Popup';

export const WIPFeatureDisclaimer = () => {
  const [hintPopupOpen, { open, close }] = useDisclosure();

  return (
    <>
      <FadeIn>
        <Group
          spacing="7px"
          onClick={open}
          position="center"
          sx={(t) => ({
            bottom: '0',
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
            background: t.colors.indigo[8],
            borderBottomLeftRadius: t.radius.lg,
            borderBottomRightRadius: t.radius.lg,
          })}
        >
          <span role="img" title="Work in progress emoji">
            🚧{' '}
          </span>
          <Text fw={500} size="sm" align="center">
            This feature is still under development. Click to learn more.
          </Text>
        </Group>
      </FadeIn>

      <Popup isOpen={hintPopupOpen} onClose={close}>
        <Popup.Header>Work in progress</Popup.Header>
        <Popup.Description>
          This feature is still under development. You can still use it, and give us early feedback
          while we work on it.
        </Popup.Description>

        <Popup.Body>
          <Stack spacing="md">
            {DISCORD_INVITE_LINK && (
              <Button
                fullWidth
                mt="lg"
                component="a"
                color="indigo"
                target="_blank"
                leftIcon={<BrandDiscord size={18} />}
                href={DISCORD_INVITE_LINK}
              >
                What are your initial thoughts?
              </Button>
            )}
          </Stack>
        </Popup.Body>
      </Popup>
    </>
  );
};
