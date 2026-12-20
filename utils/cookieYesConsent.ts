import { isBrowser } from './isBrowser';

const COOKIEYES_COOKIE_NAME = 'cookieyes-consent';

const parseCookieYesCookie = (cookieValue: string) =>
  cookieValue.split(',').reduce<Record<string, string>>((acc, pair) => {
    const [rawKey, rawValue] = pair.split(':');

    if (!rawKey || !rawValue) {
      return acc;
    }

    acc[rawKey.trim()] = rawValue.trim();
    return acc;
  }, {});

export const getCookieYesConsentValue = (key: string) => {
  if (!isBrowser()) {
    return undefined;
  }

  const cookie = document.cookie
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${COOKIEYES_COOKIE_NAME}=`));

  if (!cookie) {
    return undefined;
  }

  const encodedValue = cookie.slice(COOKIEYES_COOKIE_NAME.length + 1);

  if (!encodedValue) {
    return undefined;
  }

  const parsedCookie = parseCookieYesCookie(decodeURIComponent(encodedValue));
  return parsedCookie[key];
};

export const hasCookieYesConsent = (category: string) =>
  getCookieYesConsentValue('consent') === 'yes' && getCookieYesConsentValue(category) === 'yes';

export const hasCookieYesAdvertisementConsent = () => hasCookieYesConsent('advertisement');
