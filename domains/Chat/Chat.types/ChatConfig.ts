import { UIMessage } from '@ai-sdk/react';

export type ChatConfig = {
  api: string;
  headers?: Record<string, string>;
  body?: Record<string, any>;
  initialMessages?: UIMessage[];
  onError?: (error: Error) => void;
  onFinish?: () => void;
};

export type ChatUIConfig = {
  title: string;

  maxWidth?: string;
  placeholder?: string;
  loadingText?: string;
  initialContent?: string;
  oneClickReplyEnabled?: boolean;
  onReplySelected?: (reply: string) => void;
  onOpenReplyInstructions?: () => void;
};
