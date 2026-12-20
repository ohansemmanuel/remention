import React from 'react';
import { ToolUIPart } from 'ai';
import { Group, Stack, Text, Box, Divider } from '@mantine/core';
import { TextShimmer } from '@app/ui-lib/components/TextShimmer';
import { IconAlertCircle, IconFileSearch } from '@tabler/icons-react';

import { Accordion } from '@app/ui-lib/components/Accordion';
import { AIChatMarkdown } from './AIChatMarkdown';
import { SourceSearchToolInputType } from '../../Chat.tools/sourceSearch/inputSchema';
import { SourceSearchToolOutputType } from '../../Chat.tools/sourceSearch/outputSchema';
import { parseSourceSearchResults } from '../../Chat.utils/parseSourceSearchResults';

type SourceSearchToolInputAvailable = {
  type: 'tool-use';
  state: 'input-available' | 'input-streaming';
  input?: SourceSearchToolInputType;
  toolName: string;
};

type SourceSearchToolOutputAvailable = {
  type: 'tool-use';
  state: 'output-available';
  input: SourceSearchToolInputType;
  output: SourceSearchToolOutputType;
  toolName: string;
};

type SourceSearchToolMessage =
  | SourceSearchToolInputAvailable
  | SourceSearchToolOutputAvailable
  | ToolUIPart;

type Props = {
  message: SourceSearchToolMessage;
};

const isSourceSearchToolInputMessage = (
  message: SourceSearchToolMessage
): message is SourceSearchToolInputAvailable => {
  return message.state === 'input-available' || message.state === 'input-streaming';
};

const isSourceSearchToolOutputMessage = (
  message: SourceSearchToolMessage
): message is SourceSearchToolOutputAvailable => {
  return message.state === 'output-available';
};

export const AIChatSourceSearch = ({ message }: Props) => {
  if (isSourceSearchToolInputMessage(message)) {
    return (
      <Group spacing={5}>
        <IconFileSearch size={16} color="gray" />
        <Stack spacing={2}>
          <TextShimmer>{message.input?.query || 'Searching documents ...'}</TextShimmer>
        </Stack>
      </Group>
    );
  }

  if (isSourceSearchToolOutputMessage(message)) {
    switch (message.output.status) {
      case 'error':
        return (
          <Group spacing={5}>
            <IconAlertCircle size={16} color="red" />
            <Text>Error searching documents</Text>
          </Group>
        );

      case 'no_results':
        return (
          <Group spacing={5}>
            <IconFileSearch size={16} color="gray" />
            <Text>No relevant content found in the source documents</Text>
          </Group>
        );

      case 'guardrail_blocked':
        return null;

      case 'success': {
        const documents = parseSourceSearchResults(message.output.results);

        return (
          <Accordion>
            <Accordion.Item value="source-search">
              <Accordion.Control>
                <Group spacing={5}>
                  <IconFileSearch size={16} />
                  <Text size="sm">
                    {documents.length} {documents.length === 1 ? 'document' : 'documents'} found
                  </Text>
                </Group>
              </Accordion.Control>

              <Accordion.Panel>
                <Stack spacing="md">
                  {documents.map((doc, index) => (
                    <Box key={index}>
                      <Text size="sm" weight={600} mb={4}>
                        {doc.title}
                      </Text>
                      <AIChatMarkdown>{doc.content}</AIChatMarkdown>
                      {index < documents.length - 1 && <Divider mt="md" />}
                    </Box>
                  ))}
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        );
      }
    }
  }

  return null;
};
