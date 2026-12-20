import { Logger } from 'tslog';
import { NextApiResponse } from 'next';
import { Ratelimit } from '@upstash/ratelimit';

import { responseTypes } from '@app/constants/server';

import { rateLimit } from './rateLimit';
import { getNumberEnv, getOptionalNumberEnv } from './getNumberEnv';

const log = new Logger({ name: 'ai-rate-limit' });

/**
 * Requests per user per minute across all AI routes (`AI_RATE_LIMIT_PER_MINUTE`).
 * Generous, so normal use never hits it; 0 turns the limit off.
 */
export const DEFAULT_AI_RATE_LIMIT_PER_MINUTE = 30;

export const getAiRateLimitPerMinute = () =>
  getNumberEnv('AI_RATE_LIMIT_PER_MINUTE', DEFAULT_AI_RATE_LIMIT_PER_MINUTE, { min: 0 });

/**
 * Input caps for AI chat routes: how many messages one request may send, and
 * their total size in characters
 */
export const AI_CHAT_MAX_MESSAGES = 50;
export const AI_CHAT_MAX_TOTAL_CHARACTERS = 100_000;

/**
 * Output cap for AI routes that set none. Generous: room for long answers plus
 * model thinking, well above any normal response.
 */
export const AI_DEFAULT_MAX_OUTPUT_TOKENS = 32_768;

/**
 * Most images/videos from a post sent to the AI model in one automation step
 * (`AI_MAX_MEDIA_ITEMS`). Unset means no cap (all media is sent); 0 sends none.
 */
export const getAiMaxMediaItems = () => getOptionalNumberEnv('AI_MAX_MEDIA_ITEMS', { min: 0 });

let limiter: { perMinute: number; instance: Ratelimit } | null = null;

const getLimiter = (perMinute: number) => {
  if (!limiter || limiter.perMinute !== perMinute) {
    limiter = { perMinute, instance: rateLimit(perMinute, '1 m') };
  }

  return limiter.instance;
};

/**
 * One shared per-user limit for every AI route, so a single account can't run
 * up the instance's Gemini bill. Sends a 429 and returns false when the user is
 * over the limit. Fails open (allows the call) if Redis is unavailable.
 */
export const enforceAiRateLimit = async (res: NextApiResponse, userId: string) => {
  const perMinute = getAiRateLimitPerMinute();

  if (perMinute === 0) {
    return true;
  }

  try {
    const { success } = await getLimiter(perMinute).limit(`ai:${userId}`);

    if (success) {
      return true;
    }
  } catch (error) {
    log.error('AI rate limit check failed; allowing the request', error);
    return true;
  }

  log.warn('AI rate limit reached', { userId, perMinute });

  res.status(429).json({
    type: responseTypes.RATE_LIMITED,
    message: 'Too many AI requests. Please wait a minute and try again.',
  });

  return false;
};

/**
 * Approximate size of chat messages, in characters of their JSON
 */
const getMessagesSize = (messages: unknown[]) => JSON.stringify(messages).length;

const isUserMessage = (message: unknown) =>
  typeof message === 'object' && message !== null && 'role' in message && message.role === 'user';

/**
 * Keeps the most recent chat messages that fit in AI_CHAT_MAX_MESSAGES and
 * AI_CHAT_MAX_TOTAL_CHARACTERS, dropping the oldest first, so long chats keep
 * working while each request stays bounded. The kept history starts with a
 * user message. Returns null when the latest message alone is too large.
 */
export const trimChatMessages = <T>(messages: T[]): T[] | null => {
  let kept = messages.slice(-AI_CHAT_MAX_MESSAGES);

  while (kept.length > 1 && getMessagesSize(kept) > AI_CHAT_MAX_TOTAL_CHARACTERS) {
    kept = kept.slice(1);
  }

  if (kept.length > 0 && getMessagesSize(kept) > AI_CHAT_MAX_TOTAL_CHARACTERS) {
    return null;
  }

  const firstUserIndex = kept.findIndex(isUserMessage);

  return firstUserIndex > 0 ? kept.slice(firstUserIndex) : kept;
};

export const CHAT_MESSAGE_TOO_LARGE_MESSAGE = `Your message is too long. Keep it under ${AI_CHAT_MAX_TOTAL_CHARACTERS.toLocaleString(
  'en-US'
)} characters.`;
