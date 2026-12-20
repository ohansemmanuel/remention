import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { isFeatureEnabled, logFeatureDisabledOnce } from '@app/utils/features';
import { FixedTimeframe } from '@app/domains/Analytics/Analytics.types/Timeframe';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';
import { mapFixedTimeframeToTimeString } from '@app/domains/Analytics/Analytics.utils/mapFixedTimeframeToTimeString';

const log = new Logger({ name: 'replies-timeseries' });

const fixedTimeframes: FixedTimeframe[] = ['1h', '24h', '7d', '30d', '90d', 'all'];
const mentionPlatforms: MentionPlatform[] = [
  'x',
  'linkedin',
  'reddit',
  'threads',
  'bsky',
  'facebook',
];

// POST validation schema
const replyEventSchema = yup.object({
  timestamp: yup.string().required(), // ISO string
  workspaceId: yup.string().required(),
  projectId: yup.string().required(),
  userId: yup.string().required(),
  platform: yup.string().oneOf(mentionPlatforms).required(),
  postId: yup.string().required(),
  keywordMatched: yup.string().required(),
});

// GET validation schema
const getTimeseriesSchema = yup
  .object({
    projectId: yup.string(),
    workspaceId: yup.string(),
    platform: yup.string().oneOf(mentionPlatforms),
    timeframe: yup.string().oneOf(fixedTimeframes).required('Timeframe is required'),
  })
  .test(
    'either-project-or-workspace',
    'Either projectId or workspaceId must be provided',
    (value) => Boolean(value.projectId) || Boolean(value.workspaceId)
  );

type ReplyEvent = yup.InferType<typeof replyEventSchema>;

const TINYBIRD_HOST = 'https://api.tinybird.co';
const TINYBIRD_TOKEN = process.env.TINYBIRD_API_KEY;

const publishToTinybird = async (event: ReplyEvent) => {
  // Reply analytics are optional: skip publishing when Tinybird is not configured
  if (!isFeatureEnabled('replyAnalytics')) {
    logFeatureDisabledOnce('replyAnalytics');
    return null;
  }

  // Convert camelCase to snake_case for Tinybird
  const tinybirdEvent = {
    post_id: event.postId,
    user_id: event.userId,
    platform: event.platform,
    timestamp: event.timestamp,
    project_id: event.projectId,
    workspace_id: event.workspaceId,
    keyword_matched: event.keywordMatched,
  };

  const response = await fetch(`${TINYBIRD_HOST}/v0/events?name=agent69_reply_events&wait=true`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TINYBIRD_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(tinybirdEvent),
  });

  const json = await response.json();

  if (!response.ok) {
    log.error('Failed to publish reply event to Tinybird', {
      response: json,
    });

    throw new Error(`Tinybird error: ${response.statusText}`);
  }

  log.info('Reply event published successfully', {
    response: json,
  });

  return json;
};

/**
 * Analytics are scoped to a project (checked against the workspace too, when given)
 * or to a whole workspace
 */
const checkAnalyticsAccess = ({
  userId,
  projectId,
  workspaceId,
}: {
  userId: UserId;
  projectId?: string;
  workspaceId?: string;
}) => {
  if (projectId) {
    return WorkspaceAccessService.checkProjectAccess({
      userId,
      projectId: projectId as ProjectId,
      workspaceId: workspaceId ? (workspaceId as WorkspaceId) : undefined,
    });
  }

  return WorkspaceAccessService.checkWorkspaceAccess({
    userId,
    workspaceId: (workspaceId ?? '') as WorkspaceId,
  });
};

const getTimeseries = async (params: yup.InferType<typeof getTimeseriesSchema>) => {
  const { timeframe, workspaceId, projectId, platform } = params;

  // Without Tinybird there is no reply data: return an empty series (the UI shows why)
  if (!isFeatureEnabled('replyAnalytics')) {
    return { data: [] };
  }

  // Get time range and granularity based on timeframe
  const { start, end, granularity } = mapFixedTimeframeToTimeString(timeframe as FixedTimeframe, {
    formatTinybirdDateTime: true,
  });

  // Build query parameters
  const queryParams = new URLSearchParams({
    start,
    end,
    granularity,
  });

  // Add optional filters if provided
  if (workspaceId) queryParams.append('workspaceId', workspaceId);
  if (projectId) queryParams.append('projectId', projectId);
  if (platform) queryParams.append('platform', platform);

  const response = await fetch(
    `${TINYBIRD_HOST}/v0/pipes/replies_timeseries.json?${queryParams.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${TINYBIRD_TOKEN}`,
      },
    }
  );

  if (!response.ok) {
    log.error('Failed to fetch timeseries data from Tinybird', {
      status: response.status,
      statusText: response.statusText,
    });

    throw new Error(`Tinybird error: ${response.statusText}`);
  }

  const json = (await response.json()) as {
    data: {
      start: string;
      replies: number;
      unique_posts: number;
      unique_users: number;
      platforms: MentionPlatform[];
      keywords_matched: string[];
    }[];
  };
  return json;
};

const get = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const validatedParams = await getTimeseriesSchema.validate(req.query, {
      abortEarly: true,
      stripUnknown: true,
    });

    const access = await checkAnalyticsAccess({
      userId,
      projectId: validatedParams.projectId,
      workspaceId: validatedParams.workspaceId,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    log.info('Fetching timeseries data', {
      params: validatedParams,
    });

    const data = await getTimeseries(validatedParams);

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      data: data.data,
    });
  } catch (error) {
    log.error('Error fetching timeseries:', error);

    if (error instanceof yup.ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Validation error',
        details: error.errors,
      });
    }

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to fetch timeseries data',
    });
  }
};

const post = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const validatedEvent = await replyEventSchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    // Users can only record their own reply events, for projects they can access
    if (validatedEvent.userId !== userId) {
      return sendAccessError(res, { type: 'forbidden' });
    }

    const access = await checkAnalyticsAccess({
      userId,
      projectId: validatedEvent.projectId,
      workspaceId: validatedEvent.workspaceId,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    log.info('Reply event validated', {
      event: validatedEvent,
    });

    await publishToTinybird(validatedEvent);

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      message: 'Event published successfully',
    });
  } catch (error) {
    log.error('Error publishing event:', error);

    if (error instanceof yup.ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Validation error',
        details: error.errors,
      });
    }

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to publish event',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info('Replies timeseries API request received', {
    method: req.method,
    body: req.body,
    query: req.query,
  });

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user?.id) {
    return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
  }

  const userId = user.id as UserId;

  switch (req.method) {
    case 'GET':
      return get(req, res, userId);

    case 'POST':
      return post(req, res, userId);

    default:
      return res.status(405).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not implemented',
      });
  }
}
