import { z } from 'zod';
import { Logger } from 'tslog';
import { NextApiRequest, NextApiResponse } from 'next';
import { format } from 'date-fns';

import { responseTypes } from '@app/constants/server';
import { checkBasicAuth } from '@app/utils/checkBasicAuth';
import { MentionService } from '@app/domains/Mention/Mention.service';
import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { platforms } from '@app/domains/Mention/Mention.constants/platforms';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';

const log = new Logger({ name: 'mention-freshness-tracker' });

// Schema for GET request query parameters
const getLatestMentionsSchema = z.object({
  workspaceId: z.string().optional(), // Filter by workspace ID
  keywordIds: z.string().optional(), // Comma-separated keyword IDs
  platforms: z.string().optional(), // Comma-separated platforms to check
  limit: z.coerce.number().min(1).max(1000).default(100),
});

type KeywordMentionData = {
  keywordId: KeywordId;
  keywordValue: string;
  platforms: Array<{
    platform: MentionPlatform;
    lastMentionTimestamp: number | null;
    lastMentionDate: string | null;
    lastMentionUrl: string | null;
  }>;
};

/**
 * Get the last mention for a specific keyword on a specific platform
 */
const getLastMentionForKeywordPlatform = async (
  keywordId: KeywordId,
  projectId: string,
  platform: MentionPlatform
): Promise<{
  timestamp: number | null;
  url: string | null;
}> => {
  try {
    const mentions = await MentionService.getMentions({
      projectId: projectId as ProjectId,
      keywordIds: [keywordId],
      platform,
      relevance: 'latest',
      ratings: ['high', 'medium', 'low'],
      limit: 1,
      readStatus: 'all',
    });

    if (mentions.type !== 'success' || mentions.data.length === 0) {
      return {
        timestamp: null,
        url: null,
      };
    }

    const lastMention = mentions.data[0];
    return {
      timestamp: lastMention.timestamp,
      url: lastMention.url,
    };
  } catch (error) {
    log.error('Error fetching last mention for keyword-platform', {
      keywordId,
      platform,
      error: error instanceof Error ? error.message : error,
    });
    return {
      timestamp: null,
      url: null,
    };
  }
};

/**
 * Get mention data for keywords
 */
const getKeywordMentionData = async (
  keywordIds: KeywordId[],
  targetPlatforms: MentionPlatform[]
): Promise<KeywordMentionData[]> => {
  const results: KeywordMentionData[] = [];

  // Admin script: keywords and platforms are read one at a time to keep Firestore load low
  // eslint-disable-next-line no-restricted-syntax
  for (const keywordId of keywordIds) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const keywordResult = await KeywordService.getKeyword(keywordId);
      if (keywordResult.type !== 'success') {
        log.warn('Keyword not found', { keywordId });
        // eslint-disable-next-line no-continue
        continue;
      }

      const { value: keywordValue, projectId } = keywordResult.data;

      const platformResults = [];

      // eslint-disable-next-line no-restricted-syntax
      for (const platform of targetPlatforms) {
        // eslint-disable-next-line no-await-in-loop
        const lastMentionData = await getLastMentionForKeywordPlatform(
          keywordId,
          projectId,
          platform
        );

        platformResults.push({
          platform,
          lastMentionTimestamp: lastMentionData.timestamp,
          lastMentionDate: lastMentionData.timestamp
            ? format(new Date(lastMentionData.timestamp), 'yyyy-MM-dd HH:mm:ss')
            : null,
          lastMentionUrl: lastMentionData.url,
        });
      }

      results.push({
        keywordId,
        keywordValue,
        platforms: platformResults,
      });

      log.info('Processed keyword', {
        keywordId,
        keywordValue,
        platformCount: platforms.length,
      });
    } catch (error) {
      log.error('Error processing keyword', {
        keywordId,
        error: error instanceof Error ? error.message : error,
      });
    }
  }

  return results;
};

/**
 * Handle GET request to get last mentions
 */
const handleGet = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    const validation = getLatestMentionsSchema.safeParse(req.query);

    if (!validation.success) {
      log.warn('Invalid request', {
        errors: validation.error.issues,
        query: req.query,
      });
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Invalid request parameters',
        errors: validation.error.issues,
      });
    }

    const { workspaceId, keywordIds, platforms: platformsParam, limit } = validation.data;

    // Determine target platforms
    const targetPlatforms: MentionPlatform[] = platformsParam
      ? platformsParam
          .split(',')
          .filter((p): p is MentionPlatform => platforms.some((platform) => platform.type === p))
      : platforms.map((p) => p.type);

    if (targetPlatforms.length === 0) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'No valid platforms specified',
      });
    }

    // Determine target keywords
    let targetKeywordIds: KeywordId[];

    if (keywordIds) {
      targetKeywordIds = keywordIds.split(',').map((id) => id.trim() as KeywordId);
    } else if (workspaceId) {
      const keywords = await KeywordService.getWorkspaceKeywords(workspaceId as WorkspaceId);
      targetKeywordIds = keywords.slice(0, limit).map((k) => k.id);
    } else {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Either workspaceId or keywordIds must be provided',
      });
    }

    if (targetKeywordIds.length === 0) {
      return res.status(200).json({
        type: responseTypes.SUCCESS,
        data: [],
      });
    }

    log.info('Getting last mentions', {
      keywordCount: targetKeywordIds.length,
      platforms: targetPlatforms,
      workspaceId,
    });

    const results = await getKeywordMentionData(targetKeywordIds, targetPlatforms);

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      data: results,
    });
  } catch (error) {
    log.error('Error getting last mentions:', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Check basic auth for admin access
  if (!checkBasicAuth(req)) {
    log.warn('Unauthorized request');
    return res.status(401).json({
      type: responseTypes.UNAUTHORIZED,
      message: 'Unauthorized',
    });
  }

  if (req.method !== 'GET') {
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  return handleGet(req, res);
}
