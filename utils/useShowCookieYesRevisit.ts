import { useEffect } from 'react';

export const useShowCookieYesRevisit = () => {
  useEffect(() => {
    document.body.classList.add('show-cookieyes-revisit');
    return () => {
      document.body.classList.remove('show-cookieyes-revisit');
    };
  }, []);
};
