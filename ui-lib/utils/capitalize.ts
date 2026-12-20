export const capitalize = (str: string) => {
  if (!str || typeof str !== 'string') return str;

  return str.trim().charAt(0).toUpperCase() + str.slice(1).toLowerCase();
};
