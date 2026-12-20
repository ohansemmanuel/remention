type ParsedDocument = {
  title: string;
  content: string;
};

export const parseSourceSearchResults = (results: string): ParsedDocument[] => {
  const documents: ParsedDocument[] = [];

  const titleRegex = /<title>([\s\S]*?)<\/title>/g;
  const contentRegex = /<content>([\s\S]*?)<\/content>/g;

  const titles = Array.from(results.matchAll(titleRegex)).map((match) => match[1].trim());
  const contents = Array.from(results.matchAll(contentRegex)).map((match) => match[1].trim());

  for (let i = 0; i < Math.min(titles.length, contents.length); i++) {
    documents.push({
      title: titles[i],
      content: contents[i],
    });
  }

  return documents;
};
