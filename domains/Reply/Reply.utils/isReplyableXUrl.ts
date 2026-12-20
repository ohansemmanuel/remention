export function isReplyableXUrl(url: string): boolean {
  try {
    const regex = /^https?:\/\/(?:www\.|mobile\.)?(twitter\.com|x\.com)\/\w+\/status\/\d+/i;
    return regex.test(url);
  } catch {
    return false;
  }
}
