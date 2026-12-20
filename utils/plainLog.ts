export const plainLog = (message: string, ...optionalParams: any[]): void =>
  // eslint-disable-next-line no-console
  console.log(message, ...optionalParams);

export const plainErrorLog = (message: string, ...optionalParams: any[]): void => {
  // eslint-disable-next-line no-console
  console.error(message, ...optionalParams);
};
