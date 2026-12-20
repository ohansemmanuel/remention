import { getCleanUrlWithScheme } from './getCleanUrlWithScheme';

export const isValidUrl = (url: string): boolean => {
  if (!url) return false;

  const cleanUrl = getCleanUrlWithScheme(url);

  try {
    const urlObj = new URL(cleanUrl);
    const hostname = urlObj.hostname;

    // For www. urls, require at least two dots (e.g., www.google.com)
    if (hostname.startsWith('www.')) {
      const dots = hostname.split('.').length - 1;
      return dots >= 2 && hostname.length > hostname.lastIndexOf('.') + 1;
    }

    // For other urls, require at least one dot and content after it
    return hostname.includes('.') && hostname.length > hostname.lastIndexOf('.') + 1;
  } catch {
    return false;
  }
};
