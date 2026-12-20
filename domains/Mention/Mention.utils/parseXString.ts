type Result = {
  lang?: string;
  message: string;
  created_at?: string;
  favorite_count?: number;
  reply_count?: number;
};

export function parseXString(input: string): Result {
  const parts = input.split('|');
  const message = parts[0].trim();

  const result: Result = { message };

  parts.slice(1).forEach((part) => {
    const [key, value] = part.split(':').map((s) => s.trim());

    switch (key) {
      case 'created_at':
        result.created_at = value;
        break;
      case 'favorite_count':
        result.favorite_count = parseInt(value);
        break;
      case 'reply_count':
        result.reply_count = parseInt(value);
        break;
      case 'lang':
        result.lang = value;
        break;
    }
  });

  return result;
}
