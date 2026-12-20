export const valueOrNull = <T>(value: T | null | undefined): T | null => {
  if (value === null || value === undefined) {
    return null;
  }

  return value;
};
