import { useChat } from '@ai-sdk/react';
import { useInputState } from '@mantine/hooks';
import { showNotification } from '@mantine/notifications';
import { useCallback, useEffect, useRef } from 'react';
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai';

import { ChatConfig } from '../Chat.types/ChatConfig';

/**
 * A wrapper around the ai-sdk's useChat hook
 * Includes some additional functionality for error handling, form submission, and auto-scrolling
 */
export const useAIChat = (config: ChatConfig) => {
  const [input, setInput] = useInputState('');

  const scrollAreaViewportRef = useRef<HTMLDivElement>(null);

  const useChatHelpers = useChat({
    messages: config.initialMessages,
    transport: new DefaultChatTransport({
      headers: config.headers,
      api: config.api,
      body: config.body,
    }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    onFinish: () => {
      config.onFinish?.();
    },
    onError: (error) => {
      /**
       * useChat from @ai-sdk/react (Vercel AI SDK) treats any non-2xx HTTP response as an error.
       * When it sees a failed fetch, it:
       * - Reads the response body as text
       * - Uses that text as the .message of the thrown Error
       * - This is bad for json responses with a message property
       */

      let msg = 'Something went wrong. Please try again.';
      if (error instanceof Error) {
        const errorMsg = error.message;
        try {
          const parsed = JSON.parse(errorMsg);
          if (parsed.message) {
            msg = parsed.message;
          }
        } catch {
          msg = errorMsg;
        }
      }

      showNotification({
        title: 'Oops!',
        color: 'red',
        message: msg,
      });

      config.onError?.(error);
    },
  });

  /**
   * Handle form submission
   */
  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();

      if (input.trim()) {
        useChatHelpers.sendMessage(
          {
            role: 'user',
            parts: [{ type: 'text', text: input }],
          },
          {
            /**
             * Always pass in body to ensure the latest body overrides
             * the initial body passed to the useChat default transport
             */
            body: config.body,
          }
        );
        setInput('');
      }
    },
    [input, useChatHelpers.sendMessage, config.body]
  );

  /**
   * Auto-scroll to bottom when new messages arrive
   */
  useEffect(() => {
    const viewport = scrollAreaViewportRef.current;
    if (viewport) {
      viewport.scrollTo({
        top: viewport.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [useChatHelpers.messages]);

  return {
    /**
     * @see https://ai-sdk.dev/docs/reference/ai-sdk-ui/use-chat#returns
     */
    ...useChatHelpers,
    /**
     * The function to handle form submission
     */
    handleSubmit,
    /**
     * The input value
     */
    input,
    /**
     * The ref to the scroll area viewport
     */
    scrollAreaViewportRef,
    /**
     * The function to handle the input change
     */
    handleInputChange: setInput,
  };
};
