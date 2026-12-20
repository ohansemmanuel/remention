export const getFirstAndLastName = (name?: string | null) => {
  if (!name || typeof name !== 'string') {
    return ['', ''];
  }

  const normalizedName = name.trim();

  const names = normalizedName.split(' ');

  return [
    names[0],
    names
      .slice(1)
      .filter((v) => v)
      .join(' '),
  ];
};
