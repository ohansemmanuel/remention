/**
 * Extracts Reddit image URLs from content text using embeddedLinks and returns cleaned content with extracted URLs
 */
export const extractRedditImageUrls = (content: string, embeddedLinks: string[] = []) => {
  const extractedImages: string[] = [];
  let cleanedContent = content;

  // Process each embedded link
  embeddedLinks.forEach((link) => {
    // Check if the link is an image URL first
    if (isRedditImageUrl(link)) {
      extractedImages.push(link);
      // Replace the image URL with empty string
      cleanedContent = cleanedContent.replace(link, '');
    }
    // For non-image links, we don't remove them from content
  });

  // Only clean up excessive consecutive spaces, but preserve newlines and structure
  cleanedContent = cleanedContent
    .replace(/[ \t]{2,}/g, ' ') // Multiple consecutive spaces/tabs become single space
    .replace(/\n{3,}/g, '\n\n') // More than 2 consecutive newlines become 2 newlines
    .trim(); // Only trim start and end

  return {
    cleanedContent,
    extractedImages: [...new Set(extractedImages)], // Remove duplicates
  };
};

/**
 * Check if a URL is a Reddit image URL
 */
const isRedditImageUrl = (url: string): boolean => {
  try {
    const parsedUrl = new URL(url);
    const pathname = parsedUrl.pathname.toLowerCase();
    const hostname = parsedUrl.hostname.toLowerCase();

    // Check for image extensions
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'];
    const hasImageExtension = imageExtensions.some((ext) => pathname.includes(ext));

    if (!hasImageExtension) {
      return false;
    }

    // Check for Reddit image domains
    const redditImageDomains = [
      'preview.redd.it',
      'i.redd.it',
      'i.imgur.com',
      'external-preview.redd.it',
    ];

    return (
      redditImageDomains.some((domain) => hostname.includes(domain)) ||
      // Or if it has Reddit-specific query parameters
      parsedUrl.search.includes('preview.redd.it') ||
      parsedUrl.search.includes('format=pjpg') ||
      parsedUrl.search.includes('auto=webp')
    );
  } catch {
    return false;
  }
};
