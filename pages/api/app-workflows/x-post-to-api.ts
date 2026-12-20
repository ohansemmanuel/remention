import axios from 'axios';
import * as yup from 'yup';
import { NextApiRequest, NextApiResponse } from 'next';
import { buffer } from 'node:stream/consumers';

import { getAxiosErrorData } from '@app/utils/getAxiosErrorData';
import { XToken } from '@app/domains/Social/Social.types/SocialToken';
import { SocialTokenService } from '@app/domains/Social/Social.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { getXApiErrorDetail } from '@app/domains/Social/Social.utils/xApiError';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { XPostToApiRequest, XPostToApiResponse } from '@app/workflows/xReplyExecution/types';

import {
  hasQStashSigningKeys,
  verifyQStashSignature,
  isMissingRequiredQStashSigningKeys,
} from '@app/utils/qstashSignature';

/**
 * Called by QStash (`context.call` in the X reply workflow). The raw body is
 * needed to verify the QStash signature, so Next's body parser is off.
 */
export const config = {
  api: {
    bodyParser: false,
  },
};

type XRefreshResponse = {
  expires_in: number;
  access_token: string;
  refresh_token?: string;
  token_type: 'bearer';
  scope: string;
};

const xPostToApiBodySchema: yup.ObjectSchema<XPostToApiRequest> = yup
  .object({
    content: yup.string().required('Content is required'),
    projectId: yup.string().required('Project ID is required'),
    workspaceId: yup.string().required('Workspace ID is required'),
    replyToTweetId: yup.string().required('Reply tweet ID is required'),
    platformUserId: yup.string().required('Platform user ID is required'),
  })
  .required();

const isNonRetryableXReplyError = ({
  detail,
  statusCode,
}: {
  detail?: string;
  statusCode: number;
}) => {
  if (
    statusCode === 403 &&
    detail?.includes('not been mentioned or otherwise engaged by the author of the post') === true
  ) {
    return true;
  }

  return false;
};

const parseJsonBody = (rawBody: string): unknown => {
  try {
    return JSON.parse(rawBody);
  } catch {
    return null;
  }
};

const createXApiErrorMessage = (statusCode: number, responseData: unknown, fallback?: string) =>
  `X API error ${statusCode}: ${JSON.stringify(responseData ?? fallback ?? 'Unknown error')}`;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<XPostToApiResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Method not allowed',
      success: false,
      doNotRetry: true,
      statusCode: 405,
    });
  }

  if (isMissingRequiredQStashSigningKeys()) {
    return res.status(500).json({
      error: 'Workflow signing keys are not configured',
      success: false,
      statusCode: 500,
    });
  }

  const rawBody = (await buffer(req)).toString('utf-8');

  // Locally, without signing keys, requests are accepted unverified (like Upstash Workflow does)
  if (
    hasQStashSigningKeys() &&
    !verifyQStashSignature({ signature: req.headers['upstash-signature'], body: rawBody })
  ) {
    return res.status(401).json({
      error: 'Invalid QStash signature',
      success: false,
      doNotRetry: true,
      statusCode: 401,
    });
  }

  try {
    const validatedBody = await xPostToApiBodySchema.validate(parseJsonBody(rawBody), {
      abortEarly: false,
      stripUnknown: true,
    });

    const { content, projectId, workspaceId, platformUserId, replyToTweetId } = validatedBody;

    const token = await SocialTokenService.getToken<XToken>({
      projectId: projectId as ProjectId,
      workspaceId: workspaceId as WorkspaceId,
      platform: 'x',
      platformUserId,
    });

    if (!token) {
      return res.status(200).json({
        success: false,
        doNotRetry: true,
        statusCode: 404,
        error: `No X credentials found for user ${platformUserId}`,
      });
    }

    if (!token.refreshToken) {
      return res.status(200).json({
        success: false,
        doNotRetry: true,
        statusCode: 401,
        error: `No refresh token found for user ${platformUserId}. Please reauthenticate.`,
      });
    }

    let activeToken = token;

    if (activeToken.expiresAt && Date.now() >= activeToken.expiresAt) {
      try {
        const refreshResponse = await axios.post<XRefreshResponse>(
          'https://api.twitter.com/2/oauth2/token',
          new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: activeToken.refreshToken,
            client_id: process.env.NEXT_PUBLIC_X_CLIENT_ID || '',
          }).toString(),
          {
            headers: {
              Authorization: `Basic ${Buffer.from(
                `${process.env.NEXT_PUBLIC_X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`
              ).toString('base64')}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            timeout: 10000,
          }
        );

        const updatedExpiresAt = Date.now() + refreshResponse.data.expires_in * 1000;
        const updatedRefreshToken = refreshResponse.data.refresh_token;

        const tokenToSave = {
          ...activeToken,
          accessToken: refreshResponse.data.access_token,
          expiresAt: updatedExpiresAt,
          ...(updatedRefreshToken ? { refreshToken: updatedRefreshToken } : {}),
        };

        await SocialTokenService.saveToken<XToken>(tokenToSave);

        activeToken = {
          ...activeToken,
          accessToken: refreshResponse.data.access_token,
          expiresAt: updatedExpiresAt,
          ...(updatedRefreshToken ? { refreshToken: updatedRefreshToken } : {}),
        };
      } catch (error) {
        const errorData = getAxiosErrorData(error);

        console.error('x-post-to-api: failed to refresh token after local retry budget', {
          platformUserId,
          workspaceId,
          projectId,
          error: errorData,
        });

        return res.status(200).json({
          success: false,
          statusCode: 500,
          error: `Failed to refresh token: ${JSON.stringify(errorData)}`,
        });
      }
    }

    try {
      const response = await axios.post(
        'https://api.twitter.com/2/tweets',
        {
          text: content,
          reply: {
            in_reply_to_tweet_id: replyToTweetId,
          },
        },
        {
          headers: {
            Authorization: `Bearer ${activeToken.accessToken}`,
            'Content-Type': 'application/json',
          },
          timeout: 10000,
        }
      );

      return res.status(200).json({
        success: true,
        statusCode: response.status,
        tweetId: response.data?.data?.id,
      });
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const statusCode = error.response?.status || 500;
        const errorDetail = getXApiErrorDetail(error.response?.data);
        const errorMessage = createXApiErrorMessage(statusCode, error.response?.data, errorDetail);

        if (isNonRetryableXReplyError({ detail: errorDetail, statusCode })) {
          return res.status(200).json({
            error: errorMessage,
            success: false,
            doNotRetry: true,
            statusCode,
          });
        }

        const rateLimitResetTimestamp = error.response?.headers?.['x-rate-limit-reset'];

        console.error('x-post-to-api: failed to post to X after local retry budget', {
          statusCode,
          projectId,
          workspaceId,
          platformUserId,
          replyToTweetId,
          errorMessage,
          rateLimitResetTimestamp,
        });

        if (statusCode === 429 && rateLimitResetTimestamp) {
          const resetTimeReadable = new Date(Number(rateLimitResetTimestamp) * 1000).toUTCString();

          return res.status(200).json({
            success: false,
            statusCode,
            error: `${errorMessage}. Resets at: ${resetTimeReadable}`,
          });
        }

        return res.status(200).json({
          success: false,
          statusCode,
          error: errorMessage,
        });
      }

      const unknownErrorMessage = error instanceof Error ? error.message : 'Unknown error';

      console.error('x-post-to-api: unknown post error after local retry budget', {
        projectId,
        workspaceId,
        platformUserId,
        replyToTweetId,
        error: unknownErrorMessage,
      });

      return res.status(200).json({
        success: false,
        statusCode: 500,
        error: `Network error: ${unknownErrorMessage}`,
      });
    }
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return res.status(200).json({
        success: false,
        doNotRetry: true,
        statusCode: 400,
        error: error.errors.join(', '),
      });
    }

    const unknownErrorMessage = error instanceof Error ? error.message : 'Unknown error';

    console.error('x-post-to-api: unexpected handler error', {
      error: unknownErrorMessage,
    });

    return res.status(200).json({
      success: false,
      statusCode: 500,
      error: `Unexpected endpoint error: ${unknownErrorMessage}`,
    });
  }
}
