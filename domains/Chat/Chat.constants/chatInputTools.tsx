import React from 'react';
import { useRouter } from 'next/router';
import { Anchor, Image, Text } from '@mantine/core';
import { IconBook2 } from '@tabler/icons-react';

import { ROUTES } from '@app/constants/routes';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';

export type ChatTool = 'web_search' | 'sources';

export type ToolConfig = {
  id: ChatTool;
  label: string;
  color: string;
  visual: React.ReactNode;
  icon: React.ReactNode;
  animationDelay: number;
  description: string | React.ReactNode;
};

const SourcesLink = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();
  const workspace = router.query.workspace?.toString();
  const project = router.query.project?.toString();

  const href =
    workspace && project
      ? ROUTES.sources.replace(':workspace', workspace).replace(':project', project)
      : '#';

  return <Anchor href={href}>{children}</Anchor>;
};

export const CHAT_TOOLS_CONFIG: ToolConfig[] = [
  {
    id: 'web_search',
    label: 'Web search',
    description: 'Search the web for latest information',
    visual: (
      <Image
        alt="web search illustration"
        src="/images/chat_tools/pop_blue_web_search.png"
        maw="75%"
      />
    ),
    icon: (
      <Image
        width={25}
        height={25}
        alt="Chrome"
        style={{ borderRadius: '50%' }}
        src={`${GOOGLE_FAVICON_URL}https://chrome.com/`}
      />
    ),
    color: 'pink.6',
    animationDelay: 0.1,
  },
  {
    id: 'sources',
    label: 'Sources',
    description: (
      <Text>
        Use your project's <SourcesLink>knowledge base</SourcesLink>
      </Text>
    ),
    visual: (
      <Image
        maw="65%"
        alt="stack of pink books illustration"
        src="/images/chat_tools/stack_of_pink_books.png"
      />
    ),
    icon: <IconBook2 size={25} />,
    color: 'green.6',
    animationDelay: 0,
  },
];

export const TOOL_ANIMATION_CONFIG = {
  initial: { opacity: 0, scale: 0.5, y: 20 },
  animate: {
    y: 0,
    scale: 1,
    opacity: 1,
    transition: {
      damping: 20,
      type: 'spring',
      stiffness: 400,
    },
  },
  exit: {
    y: -20,
    scale: 0.5,
    opacity: 0,
    transition: {
      damping: 20,
      type: 'spring',
      stiffness: 400,
    },
  },
};

export const TOOL_PREVIEW_ANIMATION_CONFIG = {
  initial: { opacity: 0, x: -10, scale: 0.9 },
  animate: { opacity: 1, x: 0, scale: 1 },
  exit: { opacity: 0, x: -10, scale: 0.9 },
  transition: { duration: 0.15 },
};
