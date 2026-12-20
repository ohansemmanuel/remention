export const isValidUrl = (url: string) => {
  const formattedUrl = url.startsWith('http') ? url : `https://${url}`;

  try {
    // eslint-disable-next-line no-new
    new URL(formattedUrl);
    return { valid: true, formattedUrl };
  } catch (e) {
    return { valid: false, formattedUrl };
  }
};

export const getDomainWithoutWWW = (url: string) => {
  const { valid, formattedUrl } = isValidUrl(url);

  if (valid) {
    return new URL(formattedUrl).hostname.replace(/^www\./, '');
  }

  try {
    if (url.includes('.') && !url.includes(' ')) {
      return new URL(`https://${url}`).hostname.replace(/^www\./, '');
    }

    return null;
  } catch (e) {
    return null;
  }
};
