import React, { createContext, useState, useCallback } from 'react';

type AutomationBackgroundState = {
  backgroundColor: string | null;
  setBackgroundColor: (color: string | null) => void;
};

export const AutomationBackgroundContext = createContext<AutomationBackgroundState | null>(null);

type AutomationBackgroundProviderProps = {
  children: React.ReactNode;
};

export const AutomationBackgroundProvider = ({ children }: AutomationBackgroundProviderProps) => {
  const [backgroundColor, setBackgroundColorState] = useState<string | null>(null);

  const setBackgroundColor = useCallback((color: string | null) => {
    setBackgroundColorState(color);
  }, []);

  return (
    <AutomationBackgroundContext.Provider
      value={{
        backgroundColor,
        setBackgroundColor,
      }}
    >
      {children}
    </AutomationBackgroundContext.Provider>
  );
};
