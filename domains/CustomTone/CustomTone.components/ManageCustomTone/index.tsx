import { useMutation, useQueryClient } from 'react-query';
import { showNotification } from '@mantine/notifications';
import React, { useCallback, useEffect, useState } from 'react';

import { Popup } from '@app/ui-lib/components/Popup';
import { assertNever } from '@app/utils/assertNever';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import {
  useAddLinkForm,
  usePasteTextForm,
  AddLinkFormProvider,
  PasteTextFormProvider,
  useEditCustomToneForm,
  EditCustomToneFormProvider,
} from './form-context';
import { Msg, State } from './types';
import { CreateCustomTone } from './CreateCustomTone';

import { createCustomTone } from '../../CustomTone.api/createCustomTone';
import { getCustomTonesQueryKey } from '../../CustomTone.api/getCustomTones';
import { EditCustomTone } from './EditCustomTone';

type CreateCustomToneProps = {
  isOpen: boolean;
  onClose: () => void;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  initialState?: State;
};

export const ManageCustomTone = ({
  isOpen,
  onClose,
  projectId,
  workspaceId,
  initialState,
}: CreateCustomToneProps) => {
  const queryClient = useQueryClient();

  const [state, setState] = useState<State>(
    initialState ?? { type: 'create_tone', action: 'idle' }
  );

  const pasteTextForm = usePasteTextForm({
    initialValues: {
      text: '',
    },
    validate: {
      text: (value) => (value.trim() === '' ? 'No text content provided' : null),
    },
  });

  const addLinkForm = useAddLinkForm({
    initialValues: {
      links: [{ url: '' }],
    },
    validate: {
      links: {
        url: (value) => {
          if (value.trim() === '') return 'Link cannot be empty';
          try {
            const url = value.startsWith('https://') ? value : `https://${value}`;
            new URL(url);
            return null;
          } catch {
            return 'Please enter a valid URL';
          }
        },
      },
    },
  });

  const editCustomToneForm = useEditCustomToneForm({
    initialValues:
      initialState?.type === 'edit_tone'
        ? {
            name: initialState.initialTone.name,
            style: initialState.initialTone.style,
            summary: initialState.initialTone.summary,
            userExamples: initialState.initialTone.userExamples,
          }
        : {
            name: '',
            style: '',
            summary: '',
            userExamples: [],
          },
    validate: {
      name: (value) => (value.trim() === '' ? 'Name cannot be empty' : null),
      style: (value) => (value.trim() === '' ? 'Style cannot be empty' : null),
      summary: (value) => (value.trim() === '' ? 'Summary cannot be empty' : null),
      userExamples: (value) => (value.length === 0 ? 'User examples cannot be empty' : null),
    },
  });

  /**
   * Re-initializing component to ensure latest initial state is used
   * Not the cleanest solution but the component is typically already mounted with a stale initial state
   */
  useEffect(() => {
    if (initialState?.type === 'edit_tone') {
      setState(initialState);

      editCustomToneForm.setValues({
        name: initialState.initialTone.name,
        style: initialState.initialTone.style,
        summary: initialState.initialTone.summary,
        userExamples: initialState.initialTone.userExamples,
      });
    }
  }, [initialState]);

  const { mutate: createTone, isLoading } = useMutation({
    mutationFn: createCustomTone,
    onSuccess: (data) => {
      queryClient.invalidateQueries(getCustomTonesQueryKey([projectId]));

      addLinkForm.reset();
      pasteTextForm.reset();

      showNotification({
        title: 'Tone created',
        message: 'You can now use or edit the tone',
        color: 'green',
      });

      editCustomToneForm.setValues({
        name: data.name,
        style: data.style,
        summary: data.summary,
        userExamples: data.userExamples,
      });

      setState({
        type: 'edit_tone',
        initialTone: data,
      });
    },
    onError: (error) => {
      const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';

      showNotification({
        color: 'red',
        message: errorMessage,
        title: 'Error creating tone',
      });
    },
  });

  useEffect(() => {
    if (
      state.type === 'create_tone' &&
      (state.action === 'add_link' || state.action === 'paste_text')
    ) {
      setState((prevState) => ({
        ...prevState,
        loading: isLoading,
      }));
    }
  }, [isLoading]);

  const handleClose = () => {
    onClose();
  };

  const onMsg = useCallback((msg: Msg) => {
    switch (msg.type) {
      case 'tone_created':
        setState({ type: 'edit_tone', initialTone: msg.tone });
        break;

      case 'add_link_clicked':
        setState({ type: 'create_tone', action: 'add_link', loading: false });
        break;

      case 'paste_text_clicked':
        setState({ type: 'create_tone', action: 'paste_text', loading: false });
        break;

      case 'go_back_clicked': {
        switch (state.type) {
          case 'create_tone':
            setState({ type: 'create_tone', action: 'idle' });
            break;

          case 'edit_tone':
            setState({ type: 'create_tone', action: 'idle' });
            break;

          default:
            return assertNever(state);
        }
        break;
      }

      case 'create_tone_from_links_submitted':
        createTone({
          urls: msg.links.map((link) => link.url),
          projectId,
          workspaceId,
        });
        break;

      case 'create_tone_from_text_submitted':
        createTone({
          text: msg.text,
          projectId,
          workspaceId,
        });
        break;

      case 'tone_updated': {
        addLinkForm.reset();
        pasteTextForm.reset();
        editCustomToneForm.reset();

        handleClose();
        break;
      }

      default:
        return assertNever(msg);
    }
  }, []);

  return (
    <Popup isOpen={isOpen} onClose={handleClose} size="md">
      {(() => {
        switch (state.type) {
          case 'create_tone':
            return (
              <PasteTextFormProvider form={pasteTextForm}>
                <AddLinkFormProvider form={addLinkForm}>
                  <CreateCustomTone state={state} onMsg={onMsg} />
                </AddLinkFormProvider>
              </PasteTextFormProvider>
            );

          case 'edit_tone':
            return (
              <EditCustomToneFormProvider form={editCustomToneForm}>
                <EditCustomTone state={state} onMsg={onMsg} />
              </EditCustomToneFormProvider>
            );
        }
      })()}
    </Popup>
  );
};
