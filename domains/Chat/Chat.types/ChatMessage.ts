import { UIMessage } from 'ai';

export type ChatTextMessage = {
  text: string;
  role: UIMessage['role'];
};
