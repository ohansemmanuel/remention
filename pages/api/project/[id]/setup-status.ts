import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { firestore } from 'firebase-admin';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectService } from '@app/domains/Project/Project.service';
import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { SourcesService } from '@app/domains/Sources/Sources.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { UserActivationService } from '@app/domains/User/User.service/UserActivationService';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

initializeFirebaseAdmin();

const log = new Logger({ name: 'project-setup-status-api' });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    const projectId = req.query.id as ProjectId;

    if (!projectId) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Project ID is required',
      });
    }

    const projectAccess = await WorkspaceAccessService.checkProjectAccess({
      userId: user.id as UserId,
      projectId,
    });

    if (projectAccess.type !== 'success') {
      return sendAccessError(res, projectAccess);
    }

    const [projectResult, keywords, userActivation, websiteSources, textSources] =
      await Promise.all([
        ProjectService.getProjectById(projectId),
        KeywordService.getProjectKeywords(projectId),
        UserActivationService.getActivation(user.id as UserId),
        SourcesService.getSourcesByProjectId(projectId, 'website').catch(() => []),
        SourcesService.getSourcesByProjectId(projectId, 'text').catch(() => []),
      ]);

    const hasReplyInstruction =
      projectResult.type === 'success' && !!projectResult.data.replyInstruction;
    const hasSearchQuery = keywords.some((k) => !!k.query);
    const hasRatingFocus = keywords.some((k) => !!k.ratingFocus);
    const hasSources = websiteSources.length > 0 || textSources.length > 0;

    let hasFirstReplyGeneration = userActivation?.hasFirstMentionReplyGeneration ?? false;

    if (!hasFirstReplyGeneration && projectResult.type === 'success') {
      const workspaceId = projectResult.data.workspaceId as WorkspaceId;
      try {
        const db = firestore();
        const opsSnapshot = await db
          .collection('ai_credits')
          .doc(workspaceId)
          .collection('operations')
          .where('operationType', '==', 'ai_reply_generation')
          .where('context.projectId', '==', projectId)
          .where('status', '==', 'confirmed')
          .limit(1)
          .get();

        if (!opsSnapshot.empty) {
          hasFirstReplyGeneration = true;
        }
      } catch (err) {
        log.warn('Failed to check credit operations for reply generation', { err });
      }
    }

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      data: {
        hasReplyInstruction,
        hasSearchQuery,
        hasRatingFocus,
        hasSources,
        hasFirstReplyGeneration,
      },
    });
  } catch (error) {
    log.error('Error fetching setup status:', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
