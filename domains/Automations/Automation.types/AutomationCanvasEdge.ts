export type EdgeRunState =
  | { status: 'loading' }
  | { status: 'success' }
  | { status: 'paused' }
  | { status: 'error'; error: string }
  | { status: 'blocked'; blocked: string }
  | undefined;
