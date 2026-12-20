export const isValidEmail = (email: string) => {
  // This regex is a basic check and may not catch all valid/invalid email formats
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
};
