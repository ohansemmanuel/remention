export const isLocalEnv = () =>
  window.location.hostname === 'localhost' ||
  window.location.hostname.includes('.localhost') ||
  window.location.hostname.includes('127.0.0.1') ||
  window.location.hostname === '127.0.0.1' ||
  process.env.FIRESTORE_EMULATOR_HOST;
