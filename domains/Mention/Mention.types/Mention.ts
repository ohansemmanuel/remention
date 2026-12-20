import { Timestamp } from 'firebase-admin/firestore';
import { Label } from '@app/domains/Label/Label.types/Label';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { platforms } from '../Mention.constants/platforms';

export type MentionPlatform = (typeof platforms)[number]['type'];

/**
 * Base form of a mention e.g., as fetched from core services such as Exa, Tavily, etc.
 * Does not include enrichment data
 */
export type Mention = {
  id: string;
  url: string;
  text: string;
  title: string;
  author: string;
  keyword: string;
  labels?: Label[];
  isRead?: boolean;
  timestamp: number | null;
  platform: MentionPlatform;
};

/**
 * A mention with relevance data
 * This is the type that is returned by the AI enrichment agent
 */
export type MentionWithRelevance = Mention & {
  relevance: MentionRelevance;
};

/**
 * Database-ready enriched mention type with TTL and enrichment data
 * DTO converted to client-friendly format
 */
export type EnrichedMention = Omit<EnrichedMentionDTO, 'createdAt' | 'updatedAt' | 'ttl'> & {
  createdAt: number;
  updatedAt: number;
  ttl: number;
  labels: Label[];
};

export type Nullable<T> = {
  [K in keyof T]: T[K] | null;
};

export type TwitterMention = (Mention | MentionWithRelevance) & {
  platform: 'x';
  engagement?: Nullable<{
    likes: number;
    retweets: number;
    replies: number;
    bookmarks: number;
    views: number;
  }>;
  authorDetails?: Nullable<{
    followers: number;
    verified: boolean;
    profileUrl: string;
    profileImageUrl: string;
    username: string;
  }>;
  metadata?: Nullable<{
    timestamp: string;
    content: string;
  }>;
  media?: Nullable<{
    images?: string[];
    videos?: string[];
  }>;
};

export type LinkedInMention = (Mention | MentionWithRelevance) & {
  platform: 'linkedin';
  engagement?: Nullable<{
    likes: number;
    comments: number;
    shares?: number;
  }>;
  authorDetails?: Nullable<{
    profileUrl: string;
    userTitle: string;
    followers: number;
    profileImageUrl: string;
    accountType: string;
  }>;
  metadata?: Nullable<{
    postType: string;
    timestamp: string;
    hashtags: string[];
    content: string;
    contentHtml: string;
    title: string;
  }>;
  media?: Nullable<{
    images: string[];
    videos: string[];
  }>;
};

export type RedditMention = (Mention | MentionWithRelevance) & {
  platform: 'reddit';
  engagement?: Nullable<{
    likes: null;
    upvotes: number;
    comments: number;
    postKarma: number;
  }>;
  metadata?: Nullable<{
    subreddit: string;
    timestamp: string;
    tag: string;
    communityDescription: string;
    communityMembers: number;
    embeddedLinks: string[];
    title: string;
    content: string;
  }>;
  authorDetails?: Nullable<{
    profileUrl: string;
    username: string;
    bioDescription: string;
  }>;
  media?: Nullable<{
    images: string[];
    videos: string[];
  }>;
};

export type FacebookMention = (Mention | MentionWithRelevance) & {
  platform: 'facebook';
  engagement?: Nullable<{
    likes: number;
    comments: number;
    shares: number;
  }>;
  authorDetails?: Nullable<{
    profileUrl: string;
    username: string;
    profileImageUrl: string;
    isVerified: boolean;
    profileId: string;
  }>;
  metadata?: Nullable<{
    postType: string;
    timestamp: string;
    hashtags: string[];
    postId: string;
    isSponsored: boolean;
    title: string;
    content: string;
  }>;
  media?: Nullable<{
    images: string[];
    videos: string[];
  }>;
};

export type ThreadsMention = (Mention | MentionWithRelevance) & {
  platform: 'threads';
  engagement?: {
    likes: number;
    replies: number;
    reposts: number;
  };
  authorDetails?: {
    profileUrl: string;
    verified?: boolean;
  };
  metadata?: {
    postType: 'threads_post' | 'threads_reply';
    timestamp: string;
    content: string;
  };
  media?: {
    images?: string[];
    videos?: string[];
  };
};

export type InstagramMention = (Mention | MentionWithRelevance) & {
  platform: 'instagram';
  engagement?: {
    likes: number;
    comments: number;
  };
  authorDetails?: {
    profileUrl: string;
    verified?: boolean;
    followers?: number;
  };
  metadata?: {
    postType: 'instagram_post' | 'instagram_story' | 'instagram_reel';
    timestamp: string;
    location?: string;
    hashtags?: string[];
  };
  media?: {
    images?: string[];
    videos?: string[];
    carousel?: string[];
  };
};

export type TikTokMention = (Mention | MentionWithRelevance) & {
  platform: 'tiktok';
  engagement?: {
    likes: number;
    comments: number;
    shares: number;
    views?: number;
  };
  authorDetails?: {
    profileUrl: string;
    verified?: boolean;
    followers?: number;
  };
  metadata?: {
    postType: 'tiktok_video';
    timestamp: string;
    duration?: number;
    hashtags?: string[];
    music?: string;
  };
  media?: {
    videoUrl?: string;
    coverImage?: string;
  };
};

export type YoutubeMention = (Mention | MentionWithRelevance) & {
  platform: 'youtube';
  engagement?: {
    likes: number;
    views: number;
    comments: number;
  };
  authorDetails?: {
    profileUrl: string;
    channelUrl: string;
    username: string;
    handle?: string;
    avatarUrl?: string;
    subscribers?: number;
    verified?: boolean;
  };
  metadata?: {
    postType?: string;
    timestamp?: string;
    description?: string;
    videoId: string;
    videoLength?: number;
    transcript?: string;
    tags?: string[];
    isSponsored?: boolean;
    isAgeRestricted?: boolean;
  };
  media?: {
    videoUrl?: string;
    previewImage?: string;
  };
};

export type BlueskyMention = (Mention | MentionWithRelevance) & {
  platform: 'bsky';
  engagement?: {
    likes: number;
    reposts: number;
    replies: number;
    quotes?: number;
  };
  authorDetails?: {
    profileUrl: string;
    handle: string;
    displayName?: string;
    avatar?: string;
    description?: string;
    followersCount?: number;
    verified?: boolean;
  };
  metadata?: {
    postType: 'bluesky_post' | 'bluesky_reply';
    timestamp: string;
    language?: string;
    hashtags?: string[];
    content: string;
  };
  media?: {
    images?: string[];
    videos?: string[];
    external?: {
      url: string;
      title?: string;
      description?: string;
      thumbnail?: string;
    };
  };
};

/**
 * The type that is returned after data enrichment e.g., from BrightData
 */
export type MentionWithDataEnrichment =
  | TwitterMention
  | LinkedInMention
  | RedditMention
  | FacebookMention
  | ThreadsMention
  | InstagramMention
  | TikTokMention
  | YoutubeMention
  | BlueskyMention;

export type MentionRelevance = {
  reason: string;
  ratingScore: number;
  rating: 'high' | 'medium' | 'low';
};

/**
 * The DTO that is stored in the database
 * Includes TTL and enrichment data
 */
export type EnrichedMentionDTO = MentionWithDataEnrichment & {
  ttl: Timestamp;
  keywordId: KeywordId;
  projectId: ProjectId;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  workspaceId: WorkspaceId;
  relevance: MentionRelevance;
  labelIds?: string[];
};

export type MentionCursor = {
  id: string;
  timestamp: number;
  ratingScore: number;
  createdAt?: number;
};
