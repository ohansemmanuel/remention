type LemonSqueezyType = {
  Url: {
    Build: (url: string) => string;
  };
};

declare global {
  interface Window {
    LemonSqueezy: LemonSqueezyType;
  }
}

export {};
