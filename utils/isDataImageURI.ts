export const isDataImageURI = (url: string): boolean => {
  const dataUrlPattern = /^data:image/i;
  return dataUrlPattern.test(url);
};
