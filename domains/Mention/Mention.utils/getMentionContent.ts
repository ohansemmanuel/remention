import { extractRedditImageUrls } from '@app/utils/extractRedditImageUrls';
import { Mention, MentionWithDataEnrichment } from '../Mention.types/Mention';

export const getMentionContent = (mention: MentionWithDataEnrichment | Mention) => {
  switch (mention.platform) {
    case 'reddit': {
      if ('metadata' in mention) {
        const enrichedTitle =
          mention.metadata && 'title' in mention.metadata ? mention.metadata.title : null;

        const enrichedContent =
          mention.metadata && 'content' in mention.metadata ? mention.metadata.content : null;

        const existingMedia = 'media' in mention ? mention.media : null;

        const tag =
          'metadata' in mention && mention.metadata && 'tag' in mention.metadata
            ? mention.metadata.tag
            : null;

        const subreddit =
          'metadata' in mention && mention.metadata && 'subreddit' in mention.metadata
            ? mention.metadata.subreddit
            : null;

        const embeddedLinks = ('metadata' in mention && mention.metadata?.embeddedLinks) || [];

        // Extract image URLs from content for Reddit (sometimes posts include image urls in the text)
        const contentToProcess = enrichedContent ?? mention.text;
        const { cleanedContent, extractedImages } = extractRedditImageUrls(
          contentToProcess,
          embeddedLinks
        );

        // Merge extracted images with existing media
        const existingImages = existingMedia?.images || [];
        const allImages = [...existingImages, ...extractedImages];

        const media =
          existingMedia || extractedImages.length > 0
            ? {
                images: allImages,
                videos: existingMedia?.videos || [],
              }
            : null;

        return {
          tag,
          media,
          subreddit,
          contentHtml: null,
          content: cleanedContent,
          title: enrichedTitle ?? mention.title,
        };
      }
      // Handle case where there's no metadata but still extract images from mention.text
      const { cleanedContent, extractedImages } = extractRedditImageUrls(mention.text, []);

      const media =
        extractedImages.length > 0
          ? {
              images: extractedImages,
              videos: [],
            }
          : null;

      return {
        media,
        tag: null,
        subreddit: null,
        contentHtml: null,
        title: mention.title,
        content: cleanedContent ?? mention.text,
      };
    }

    case 'youtube': {
      const previewImage =
        'media' in mention && mention.media && 'previewImage' in mention.media
          ? mention.media.previewImage
          : null;

      return {
        tag: null,
        subreddit: null,
        contentHtml: null,
        title: mention.title,
        content: mention.text,
        media: previewImage ? { images: [previewImage] } : null,
      };
    }

    case 'x':
    case 'bsky':
    case 'facebook':
    case 'threads':
    case 'linkedin': {
      if ('metadata' in mention) {
        const enrichedTitle =
          mention.metadata && 'title' in mention.metadata ? mention.metadata.title : null;

        const enrichedContent =
          mention.metadata && 'content' in mention.metadata ? mention.metadata.content : null;

        const enrichedContentHtml =
          mention.metadata && 'contentHtml' in mention.metadata
            ? mention.metadata.contentHtml
            : null;

        const media = 'media' in mention ? mention.media : null;

        return {
          media,
          tag: null,
          subreddit: null,
          contentHtml: enrichedContentHtml,
          title: enrichedTitle ?? mention.title,
          content: enrichedContent ?? mention.text,
        };
      }
      return {
        tag: null,
        media: null,
        subreddit: null,
        title: mention.title,
        content: mention.text,
        contentHtml: mention.text,
      };
    }

    default:
      return {
        tag: null,
        media: null,
        subreddit: null,
        title: mention.title,
        content: mention.text,
        contentHtml: mention.text,
      };
  }
};
