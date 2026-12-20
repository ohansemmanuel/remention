import React from 'react';
import { ToolUIPart } from 'ai';
import { IconWorld } from '@tabler/icons-react';
import { Avatar, Group, Stack, Text, Tooltip } from '@mantine/core';

import { GOOGLE_FAVICON_URL } from '@app/constants/ui';
import { TextShimmer } from '@app/ui-lib/components/TextShimmer';
import { getDomainWithoutWWW } from '@app/ui-lib/utils/getDomainWithoutWWW';
import { Accordion } from '@app/ui-lib/components/Accordion';
import { WebSearchToolInputType } from '@app/domains/Chat/Chat.tools/webSearch/inputSchema';
import { WebSearchToolOutputType } from '@app/domains/Chat/Chat.tools/webSearch/outputSchema';

import { AIChatMarkdown } from './AIChatMarkdown';

type WebSearchToolInputAvailable = {
  type: 'tool-use';
  state: 'input-available' | 'input-streaming';
  input?: WebSearchToolInputType;
  toolName: string;
};

type WebSearchToolOutputAvailable = {
  type: 'tool-use';
  state: 'output-available';
  input: WebSearchToolInputType;
  output: WebSearchToolOutputType;
  toolName: string;
};

type WebSearchToolMessage = WebSearchToolInputAvailable | WebSearchToolOutputAvailable | ToolUIPart;

type Props = {
  message: WebSearchToolMessage;
};

const isWebSearchInputMessage = (
  message: WebSearchToolMessage
): message is WebSearchToolInputAvailable => {
  return message.state === 'input-available' || message.state === 'input-streaming';
};

const isWebSearchOutputMessage = (
  message: WebSearchToolMessage
): message is WebSearchToolOutputAvailable => {
  return message.state === 'output-available';
};

export const AIChatWebSearch = ({ message }: Props) => {
  if (isWebSearchInputMessage(message)) {
    return (
      <Group spacing={5}>
        <IconWorld size={16} color="gray" />
        <Stack spacing={2}>
          <TextShimmer>{message.input?.query || 'Searching the web ...'}</TextShimmer>
        </Stack>
      </Group>
    );
  }

  if (isWebSearchOutputMessage(message)) {
    return (
      <Accordion>
        <Accordion.Item value="reasoning">
          <Accordion.Control>
            <Group>
              <Text>Web search results</Text>

              {message.output.citations && (
                <Avatar.Group spacing={4}>
                  {message.output.citations
                    .slice(0, 7)
                    .map(
                      (citation: WebSearchToolOutputType['citations'][number], index: number) => (
                        <Tooltip
                          maw={350}
                          withinPortal
                          multiline
                          color="dark.6"
                          key={index}
                          label={`${citation.title} - ${getDomainWithoutWWW(citation.url)}`}
                        >
                          <Avatar
                            size={20}
                            radius="xl"
                            src={`${GOOGLE_FAVICON_URL}${getDomainWithoutWWW(citation.url)}`}
                          />
                        </Tooltip>
                      )
                    )}
                  {message.output.citations.length > 7 && (
                    <Avatar radius="xl" size={20}>
                      +{message.output.citations.length - 7}
                    </Avatar>
                  )}
                </Avatar.Group>
              )}
            </Group>
          </Accordion.Control>
          <Accordion.Panel>
            <AIChatMarkdown>{message.output.answer}</AIChatMarkdown>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion>
    );
  }

  return null;
};
