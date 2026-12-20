import { Timestamp } from 'firebase-admin/firestore';

export type CommonWarmupScheduleDTO = {
  platformUserId: string;

  activeDays: number;
  targetWarmupDays: number;

  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type DefaultRedditWarmupScheduleDTO = CommonWarmupScheduleDTO & {
  platform: 'reddit';
  warmupType: 'default';
  startingKarma: number;
  karmaGoal?: undefined;
};

export type RedditKarmaBuilderWarmupScheduleDTO = CommonWarmupScheduleDTO & {
  platform: 'reddit';
  warmupType: 'reddit_karma_builder';
  startingKarma: number;
  karmaGoal: number;
};

export type RedditWarmupScheduleDTO =
  | DefaultRedditWarmupScheduleDTO
  | RedditKarmaBuilderWarmupScheduleDTO;

// Union of all warmup schedule types
export type WarmupScheduleDTO = RedditWarmupScheduleDTO;
