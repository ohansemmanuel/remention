const SUBDOMAIN_REGEX = /(?:http[s]*:\/\/)*(.*?)\.(?=[^/]*\..{2,5})/i;

export const getSubDomain = (s: string) => {
  const match = s.match(SUBDOMAIN_REGEX);
  if (!match) {
    return null;
  }

  return match[1];
};
