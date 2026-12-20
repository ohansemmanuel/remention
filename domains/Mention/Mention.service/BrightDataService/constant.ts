import { MentionPlatform } from '../../Mention.types/Mention';

type SupportedMentionPlatforms = Exclude<
  MentionPlatform,
  'facebook' | 'instagram' | 'tiktok' | 'bsky' | 'threads'
>;

export const BRIGHT_DATA_CONFIG: {
  API_BASE_URL: string;
  DATASET_IDS: Record<SupportedMentionPlatforms, string>;
  RATE_LIMITS: {
    SYNC_MAX_URLS_PER_REQUEST: number;
    MAX_CONCURRENT_REQUESTS: number;
    REQUEST_TIMEOUT_MS: number;
  };
  RETRY_CONFIG: {
    MAX_RETRIES: number;
    RETRY_DELAY_MS: number;
    BACKOFF_FACTOR: number;
  };
} = {
  API_BASE_URL: 'https://api.brightdata.com/datasets/v3',
  DATASET_IDS: {
    x: 'gd_lwxkxvnf1cynvib9co',
    linkedin: 'gd_lyy3tktm25m4avu764',
    reddit: 'gd_lvz8ah06191smkebj4',
    youtube: 'gd_lk56epmy2i5g7lzu0k',
    // facebook: 'gd_lyclm1571iy3mv57zw',
    // instagram: 'gd_lk5ns7kz21pck8jpis',
    // tiktok: 'gd_lu702nij2f790tmv9h',
    // bsky: 'gd_m6hn4r5s27zfhc7w4',
  } as const,
  RATE_LIMITS: {
    SYNC_MAX_URLS_PER_REQUEST: 20,
    MAX_CONCURRENT_REQUESTS: 100,
    REQUEST_TIMEOUT_MS: 60000,
  },
  RETRY_CONFIG: {
    MAX_RETRIES: 3,
    RETRY_DELAY_MS: 1000,
    BACKOFF_FACTOR: 2,
  },
} as const;
