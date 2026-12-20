import React from 'react';
import { Button, Stack, Text } from '@mantine/core';

import { Popup } from '@app/ui-lib/components/Popup';
import { assertNever } from '@app/utils/assertNever';

import { Automation } from '../Automation.types/Automation';
import { usePauseAutomation } from '../Automation.hooks/usePauseAutomation';

type PauseAutomationPopupProps = ReturnType<typeof usePauseAutomation> & {
  automation: Automation | null;
};

export const PauseAutomationPopup = ({
  mutation,
  automation,
  pauseState,
  setPauseState,
}: PauseAutomationPopupProps) => {
  switch (pauseState.type) {
    case 'idle':
      return (
        <Popup isOpen={false} onClose={() => setPauseState({ type: 'idle' })}>
          <Popup.Header> </Popup.Header>
          <Popup.Body>
            <Text></Text>
          </Popup.Body>
        </Popup>
      );

    case 'confirm_pause':
      return (
        <Popup isOpen onClose={() => setPauseState({ type: 'idle' })}>
          <Popup.Header>Pause Automation</Popup.Header>

          <Popup.Body>
            <Stack spacing="md">
              <Popup.Description>
                Are you sure you want to pause "{automation?.name}"? This will stop the workflow
                from running
              </Popup.Description>

              <Stack mt="xl">
                <Button
                  color="red"
                  onClick={() => {
                    if (automation) {
                      mutation.mutate(automation.id);
                    } else {
                      throw new Error('Automation is not defined');
                    }
                  }}
                  loading={mutation.isLoading}
                >
                  Confirm pause
                </Button>
              </Stack>
            </Stack>
          </Popup.Body>
        </Popup>
      );

    default:
      return assertNever(pauseState);
  }
};
