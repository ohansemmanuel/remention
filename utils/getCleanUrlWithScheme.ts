export const getCleanUrlWithScheme = (url: string) => {
  if (url.startsWith('www.')) {
    return `https://${url}`;
  }

  if (url.startsWith('https://') || url.startsWith('http://')) {
    return url;
  }

  return `https://www.${url}`;
};
