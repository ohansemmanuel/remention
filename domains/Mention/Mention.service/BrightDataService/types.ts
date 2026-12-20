import { Nullable } from '@app/types/Nullable';

export type BrightDataScrapeRequest = {
  input: Array<{
    url: string;
    // @TODO: Allow type-safe additional platform-specific parameters
    [key: string]: any;
  }>;
  custom_output_fields?: string;
  include_errors?: boolean;
};

export type BrightDataScrapeResponse = {
  success: boolean;
  data?: any;
  error?: string;
  status?: number;
  snapshot_id?: string; // For 202 timeout responses
};

export type BrightDataError = {
  error: string;
  message: string;
  status: number;
};

export type BrightDataTimeoutResponse = {
  snapshot_id: string;
  message: string;
};

export type BrightDataSnapshotStatus = {
  status: 'pending' | 'completed' | 'failed';
  progress?: number;
  message?: string;
};

export type BrightDataSnapshotResult = {
  snapshot_id: string;
  data: any;
  status: 'completed';
};

export type LinkedInScrapePostData = Nullable<{
  url: string;
  id: string;
  user_id: string;
  use_url: string;
  title: string;
  headline: string;
  post_text: string;
  date_posted: string;
  hashtags: string[];
  embedded_links: string[];
  images: string[];
  videos: string[];
  num_comments: number;
  num_likes: number;
  more_articles_by_user: {
    date_posted: string;
    headline: string;
    post_url: string;
  }[];
  more_relevant_posts: {
    date_posted: string;
    headline: string;
    post_url: string;
    images: string[];
    videos: string[];
    post_id: string;
    user_id: string;
    use_url: string;
    post_text: string;
    num_comments: number;
    num_likes: number;
    hashtags: string[];
    embedded_links: string[];
  }[];
  top_visible_comments: {
    use_url: string;
    user_id: string;
    user_name: string;
    comment_date: string;
    comment: string;
    tagged_users: string[];
    num_reactions: number;
    user_title: string;
  }[];
  user_followers: number;
  user_posts: number;
  user_articles: number;
  post_type: 'article' | 'post';
  account_type: string;
  post_text_html: string;
  repost: {
    repost_url: string;
    repost_user_id: string;
    repost_user_name: string;
    repost_user_title: string;
    repost_id: string;
    repost_date: string;
    repost_text: string;
    repost_attachments: string[];
    repost_hashtags: string[];
  };
  tagged_users: {
    name: string;
    link: string;
  }[];
  tagged_companies: {
    name: string;
    link: string;
  }[];
  user_title: string;
  author_profile_pic: string;
  num_connections: string;
  video_duration: string;
  external_link_data: {
    post_external_title: string;
    post_external_url: string;
    post_external_description: string;
    post_external_image: string;
  };
  video_thumbnail: string;
  document_cover_image: string;
  document_page_count: number;
}>;

export type TwitterScrapePostData = Nullable<{
  id: string;
  user_posted: string;
  name: string;
  description: string;
  date_posted: string;
  photos: string[];
  url: string;
  tagged_users: string[];
  replies: number;
  reposts: number;
  likes: number;
  views: number;
  external_url: string;
  hashtags: string[];
  followers: number;
  biography: string;
  posts_count: number;
  profile_image_link: string;
  following: number;
  is_verified: boolean;
  quotes: number;
  bookmarks: number;
  parent_post_details: {
    post_id: string;
    profile_id: string;
    profile_name: string;
  };
  external_image_urls: string[];
  videos: string[];
  quoted_post: {
    data_posted: string;
    description: string;
    photos: string[];
    post_id: string;
    profile_id: string;
    profile_name: string;
    url: string;
    videos: string[];
  };
  external_video_urls: string[];
  verification_type: string;
  user_id: string;
  context_added: string;
}>;

export type RedditScrapePostData = {
  post_id: string;
  url: string;
  user_posted: string;
  title: string;
  description: string | null;
  num_comments: number;
  date_posted: string;
  community_name: string;
  num_upvotes: number;
  photos: string[] | null;
  videos: string[] | null;
  tag: string;
  related_posts: Array<{
    community: string;
    community_url: string;
    num_comments: number;
    num_upvotes: string;
    thumbnail: string | null;
    title: string;
    url: string;
  }>;
  comments: Array<{
    comment: string;
    date_of_comment: string;
    num_replies: number;
    num_upvotes: number;
    replies: Array<{
      date_of_reply: string;
      num_replies: number;
      num_upvotes: number;
      reply: string;
      user_replying: string;
      user_url: string;
    }>;
    url: string;
    user_commenting: string;
    user_url: string;
  }>;
  community_url: string;
  community_description: string;
  community_members_num: number;
  community_rank: {
    community_rank_type: string | null;
    community_rank_value: string | null;
  };
  post_karma: number;
  bio_description: string | null;
  embedded_links: string[];
};

export type FacebookScrapePostData = Nullable<{
  url: string;
  post_id: string;
  user_url: string;
  user_username_raw: string;
  content: string;
  date_posted: string;
  hashtags: string[];
  num_comments: number;
  num_shares: number;
  num_likes_type: Array<{
    num: number;
    type: string;
  }>;
  profile_id: string;
  page_logo: string;
  page_likes: number;
  page_followers: number;
  page_is_verified: boolean;
  original_post: {
    attachments: any;
    content: string;
    date: string;
    hashtags: string[];
    post_external_link: string;
    post_external_title: string;
    post_id: string;
    post_url: string;
    user_id: string;
    user_name: string;
    user_url: string;
  };
  attachments: Array<{
    attachment_url: string;
    id: string;
    source_type: string;
    thumbnail_url: string;
    type: string;
    url: string;
    video_length: string;
    video_url: string;
  }>;
  post_external_link: string;
  post_external_title: string;
  page_url: string;
  header_image: string;
  avatar_image_url: string;
  profile_handle: string;
  has_handshake: boolean;
  is_sponsored: boolean;
  sponsor_name: string;
  shortcode: string;
  video_view_count: number;
  likes: number;
  post_image: string;
  post_type: string;
  user_handle: string;
  play_count: number;
  video_title: string;
  marketplace_price: string;
}>;

export type ThreadsScrapePostData = {
  author: string;
  content: string;
  timestamp: string;
  likes: number;
  replies: number;
  reposts: number;
  profile_url: string;
  post_url: string;
};

export type InstagramScrapePostData = {
  author: string;
  caption: string;
  timestamp: string;
  likes: number;
  comments: number;
  profile_url: string;
  post_url: string;
  media_urls?: string[];
};

export type TikTokScrapePostData = {
  author: string;
  description: string;
  timestamp: string;
  likes: number;
  comments: number;
  shares: number;
  profile_url: string;
  post_url: string;
  video_url?: string;
};

export type BlueskyScrapePostData = {
  author: string;
  content: string;
  timestamp: string;
  likes: number;
  reposts: number;
  replies: number;
  profile_url: string;
  post_url: string;
};

export type YoutubeScrapePostData = {
  url: string;
  title: string;
  youtuber: string;
  video_url?: string;
  video_length?: number;
  likes?: number;
  views?: number;
  date_posted?: string;
  description?: string;
  num_comments?: number;
  subscribers?: number;
  video_id: string;
  channel_url: string;
  preview_image?: string;
  shortcode: string;
  verified?: boolean;
  handle_name?: string;
  avatar_img_channel?: string;
  is_sponsored?: boolean;
  post_type?: string;
  transcript?: string;
  tags?: string[];
  hashtags?: Array<{ hashtag: string; link: string }>;
  is_age_restricted?: boolean;
};
