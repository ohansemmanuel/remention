import { useContext } from 'react';
import { AutomationBackgroundContext } from '../Automation.contexts/AutomationBackgroundContext';

export const useAutomationBackground = () => {
  const context = useContext(AutomationBackgroundContext);

  if (!context) {
    throw new Error('useAutomationBackground must be used within AutomationBackgroundProvider');
  }

  return context;
};
