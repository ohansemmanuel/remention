import { assertNever } from '@app/utils/assertNever';
import { Mention, MentionWithDataEnrichment } from '../Mention.types/Mention';

export type NormalizedEngagement = {
  likes: number | null;
  comments: number | null;
  shares: number | null;
  views: number | null;
  upvotes: number | null;
  postKarma: number | null;
};

export const getMentionEngagement = (
  mention: MentionWithDataEnrichment | Mention
): NormalizedEngagement => {
  // Check if mention has engagement data
  if (!('engagement' in mention) || !mention.engagement) {
    return {
      likes: null,
      comments: null,
      shares: null,
      views: null,
      upvotes: null,
      postKarma: null,
    };
  }

  switch (mention.platform) {
    case 'x': {
      return {
        upvotes: null,
        postKarma: null,
        likes: mention.engagement.likes ?? null,
        views: mention.engagement.views ?? null,
        shares: mention.engagement.retweets ?? null,
        comments: mention.engagement.replies ?? null,
      };
    }

    case 'linkedin': {
      return {
        views: null,
        upvotes: null,
        postKarma: null,
        likes: mention.engagement.likes ?? null,
        comments: mention.engagement.comments ?? null,
        shares: mention.engagement.shares ?? null,
      };
    }

    case 'reddit': {
      return {
        likes: null, // Reddit explicitly uses upvotes instead of likes
        views: null,
        shares: null,
        upvotes: mention.engagement.upvotes ?? null,
        comments: mention.engagement.comments ?? null,
        postKarma: mention.engagement.postKarma ?? null,
      };
    }

    case 'facebook': {
      return {
        views: null,
        upvotes: null,
        postKarma: null,
        likes: mention.engagement.likes ?? null,
        shares: mention.engagement.shares ?? null,
        comments: mention.engagement.comments ?? null,
      };
    }

    case 'threads': {
      return {
        views: null,
        upvotes: null,
        postKarma: null,
        likes: mention.engagement.likes ?? null,
        shares: mention.engagement.reposts ?? null,
        comments: mention.engagement.replies ?? null,
      };
    }

    case 'instagram': {
      return {
        shares: null,
        views: null,
        upvotes: null,
        postKarma: null,
        likes: mention.engagement.likes ?? null,
        comments: mention.engagement.comments ?? null,
      };
    }

    case 'tiktok': {
      return {
        upvotes: null,
        postKarma: null,
        likes: mention.engagement.likes ?? null,
        views: mention.engagement.views ?? null,
        shares: mention.engagement.shares ?? null,
        comments: mention.engagement.comments ?? null,
      };
    }

    case 'youtube': {
      return {
        shares: null,
        upvotes: null,
        postKarma: null,
        likes: mention.engagement.likes ?? null,
        views: mention.engagement.views ?? null,
        comments: mention.engagement.comments ?? null,
      };
    }

    case 'bsky': {
      return {
        views: null,
        upvotes: null,
        postKarma: null,
        likes: mention.engagement.likes ?? null,
        shares: mention.engagement.reposts ?? null,
        comments: mention.engagement.replies ?? null,
      };
    }

    default: {
      return assertNever(mention);
    }
  }
};
