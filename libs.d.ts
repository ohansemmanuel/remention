declare module '@tiptap/extension-underline';

declare module '@tiptap/extension-text-align';

declare module '@tiptap/extension-superscript';

declare module '@tiptap/extension-subscript';

interface Window {
  Tinybird: {
    trackEvent(event: string, payload?: Record<string, unknown>): void;
  };
}

declare const fbq: (...args: unknown[]) => void | undefined;
