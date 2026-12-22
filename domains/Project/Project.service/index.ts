import { Logger } from 'tslog';
import { firestore } from 'firebase-admin';

import { exa } from '@app/utils/exa';
import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { assertNever } from '@app/utils/assertNever';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import {
  getAiProviderAuthErrorStatus,
  getAiProviderAuthErrorMessage,
} from '@app/utils/ai/aiProviderAuthError';
import { WorkspaceDTO } from '@app/domains/Workspace/Workspace.types/WorkspaceDTO';
import { WorkspaceUsageService } from '@app/domains/Workspace/Workspace.service/WorkspaceUsageService';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { mapWorkspaceDTOToWorkspace } from '@app/domains/Workspace/Workspace.utils/mapWorkspaceDTOToWorkspace';

import { ProjectId } from '../Project.types/ProjectId';
import { ProjectDTO } from '../Project.types/ProjectDTO';
import { createProjectId } from '../Project.utils/createProjectId';
import { mapProjectDTOToProject } from '../Project.utils/mapProjectDTOToProject';
import { getKeywordSuggestionError } from '../Project.utils/getKeywordSuggestionError';

import { suggestProjectKeywords } from './suggestProjectKeywords';
import { cleanProjectDescription } from './cleanProjectDescription';

initializeFirebaseAdmin();

const log = new Logger({ name: 'project-service' });

type CreateNewProjectParams = {
  name: string;
  slug: string;
  url: string;
  title: string;
  createdBy: UserId;
  image: string | null;
  description: string | null;
  workspaceId: WorkspaceId;
  replyInstruction?: string | null;
};

export class ProjectService {
  private static db = firestore();

  private static collection = this.db.collection('projects');

  private static async clearWorkspaceProjectsCache(workspaceId: WorkspaceId) {
    await redis.del(redisKeys.workspace.allProjects(workspaceId));
  }

  private static async clearProjectByIdCache(projectId: ProjectId) {
    await redis.del(redisKeys.project.byId(projectId));
  }

  private static async clearProjectBySlugCache(slug: string) {
    await redis.del(redisKeys.project.bySlug(slug));
  }

  public static async isSlugAvailable(slug: string, workspaceId: WorkspaceId) {
    const snapshot = await this.collection
      .where('slug', '==', slug)
      .where('workspaceId', '==', workspaceId)
      .get();

    if (!snapshot.empty) {
      return { type: 'slug_already_exists' } as const;
    }

    return { type: 'slug_available' } as const;
  }

  public static async createNewProject({
    name,
    slug,
    url,
    title,
    image,
    createdBy,
    description,
    workspaceId,
    replyInstruction,
  }: CreateNewProjectParams) {
    const canCreateProject = await WorkspaceUsageService.incrementProjects(workspaceId);

    if (!canCreateProject) {
      return { type: 'workspace_project_limit_reached' } as const;
    }

    const validationResult = await this.isSlugAvailable(slug, workspaceId);

    switch (validationResult.type) {
      case 'slug_already_exists': {
        await WorkspaceUsageService.decrementProjects(workspaceId);
        return { type: 'slug_already_exists' } as const;
      }

      case 'slug_available': {
        const dto: ProjectDTO = {
          slug,
          url,
          name,
          title,
          image,
          createdBy,
          description,
          workspaceId,
          replyInstruction: replyInstruction ?? null,
          id: createProjectId(),
          createdAt: firestore.Timestamp.now(),
          updatedAt: firestore.Timestamp.now(),
        };

        try {
          await this.collection.doc(dto.id).set(dto);
          await this.clearWorkspaceProjectsCache(workspaceId);

          // Clear project access cache for all workspace members so they can see the new project
          const workspaceMembers = await WorkspaceMemberService.getWorkspaceMembers(workspaceId);
          await Promise.all(
            workspaceMembers.map((member) =>
              redis.del(redisKeys.workspace.memberAccessibleProjects(workspaceId, member.userId))
            )
          );

          return { type: 'success', data: dto } as const;
        } catch (error) {
          await WorkspaceUsageService.decrementProjects(workspaceId);
          throw error;
        }
      }

      default:
        return assertNever(validationResult);
    }
  }

  public static async deleteProject(projectId: ProjectId, workspaceId: WorkspaceId) {
    try {
      /**
       * TODO: This is a bit of a hack. We should have a transaction here so that if any of the operations fail, we don't have a partial failure
       */
      await Promise.all([
        this.collection.doc(projectId).delete(),
        WorkspaceUsageService.decrementProjects(workspaceId),
        KeywordService.deleteKeywordsByProjectId(projectId, workspaceId),

        this.clearWorkspaceProjectsCache(workspaceId),
        this.clearProjectByIdCache(projectId),
        this.clearProjectBySlugCache(projectId),
      ]);
      return { type: 'success' } as const;
    } catch (error) {
      return { type: 'error', message: 'Failed to delete project' } as const;
    }
  }

  public static async getProjectsByWorkspaceId(workspaceId: WorkspaceId) {
    const dataFn = async () => {
      const snapshot = await this.collection
        .where('workspaceId', '==', workspaceId)
        .orderBy('createdAt', 'desc')
        .get();

      return snapshot.docs.map((doc) => mapProjectDTOToProject(doc.data() as ProjectDTO));
    };

    return wrapRedis(redisKeys.workspace.allProjects(workspaceId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  public static async getProjectsByWorkspaceSlug(slug: string) {
    const workspaceSnapshot = await this.db
      .collection('workspaces')
      .where('slug', '==', slug)
      .limit(1)
      .get();

    if (workspaceSnapshot.empty) {
      return { type: 'workspace_not_found' } as const;
    }

    const workspaceDoc = workspaceSnapshot.docs[0];
    const workspaceData = workspaceDoc.data() as WorkspaceDTO;

    const projects = await this.getProjectsByWorkspaceId(workspaceData.id);

    return {
      type: 'success',
      data: {
        workspace: mapWorkspaceDTOToWorkspace(workspaceData),
        projects,
      },
    } as const;
  }

  public static async getProjectBySlug(slug: string) {
    const dataFn = async () => {
      const snapshot = await this.collection.where('slug', '==', slug).limit(1).get();

      if (snapshot.empty) {
        return { type: 'project_not_found' } as const;
      }

      const projectDoc = snapshot.docs[0];
      const projectData = projectDoc.data() as ProjectDTO;

      return {
        type: 'success',
        data: mapProjectDTOToProject(projectData),
      } as const;
    };

    return wrapRedis(redisKeys.project.bySlug(slug), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  public static async getProjectById(projectId: ProjectId) {
    const dataFn = async () => {
      const snapshot = await this.collection.doc(projectId).get();
      if (!snapshot.exists) {
        return { type: 'project_not_found' } as const;
      }

      return {
        type: 'success',
        data: mapProjectDTOToProject(snapshot.data() as ProjectDTO),
      } as const;
    };

    return wrapRedis(redisKeys.project.byId(projectId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  public static async getSuggestedMetadata({ url, name }: { url: string; name: string }) {
    const { results } = await exa.getContents([url], { text: true });
    const exaGetContentResult = results[0];

    const getRefinedImageURL = () => {
      if (!exaGetContentResult.image) return null;

      /**
       * Normalize malformed protocols (e.g., "htttps://" -> "https://", "htttp://" -> "http://")
       * Weird bug with Exa where it returns "htttps://" instead of "https://" e.g., with website www.namewatchlist.com
       */
      const normalizedImage = exaGetContentResult.image
        .replace(/^htt+ps:\/\//i, 'https://')
        .replace(/^htt+p:\/\//i, 'http://');

      let url;

      if (normalizedImage.startsWith('http://') || normalizedImage.startsWith('https://')) {
        url = normalizedImage;
      } else if (normalizedImage.startsWith('www.')) {
        url = `https://${normalizedImage}`;
      } else {
        url = `${url}${normalizedImage}`;
      }

      try {
        const refinedURL = new URL(url);
        return refinedURL.toString();
      } catch (error) {
        return null;
      }
    };

    const metadata = {
      title: exaGetContentResult.title || name,
      description: exaGetContentResult.text,
      image: getRefinedImageURL(),
    };

    // Run both AI calls in parallel to improve performance
    const [cleanDescriptionResult, keywordsResult] = await Promise.allSettled([
      cleanProjectDescription({
        name,
        title: metadata.title,
        rawText: metadata.description,
      }),
      suggestProjectKeywords({
        title: metadata.title,
        /**
         * Send raw content as it helps AI pick existing keywords from the website
         */
        description: exaGetContentResult.text,
      }),
    ]);

    let cleanedDescription = metadata.description;

    if (cleanDescriptionResult.status === 'fulfilled') {
      const result = cleanDescriptionResult.value;

      if (result && result.trim().length > 0) {
        cleanedDescription = result.trim();
      }
    } else {
      console.error('Failed to clean project description:', cleanDescriptionResult.reason);
    }

    const aiProviderErrorStatus = [cleanDescriptionResult, keywordsResult]
      .map((result) =>
        result.status === 'rejected' ? getAiProviderAuthErrorStatus(result.reason) : undefined
      )
      .find((statusCode) => statusCode !== undefined);

    if (aiProviderErrorStatus) {
      log.error(getAiProviderAuthErrorMessage(aiProviderErrorStatus));
    }

    let keywords: {
      value: string;
      query: string;
      ratingFocus: string;
    }[] = [];

    if (keywordsResult.status === 'fulfilled') {
      keywords = keywordsResult.value;
    } else {
      console.error('Failed to generate keywords:', keywordsResult.reason);
    }

    return {
      ...metadata,
      keywords,
      description: cleanedDescription,
      /**
       * Onboarding tells the user to add keywords themselves
       */
      keywordSuggestionError: getKeywordSuggestionError(keywordsResult, aiProviderErrorStatus),
    };
  }

  public static async updateDescription(projectId: ProjectId, description: string | null) {
    try {
      const project = await this.collection.doc(projectId).get();

      if (!project.exists) {
        return { type: 'project_not_found' } as const;
      }

      const projectData = project.data() as ProjectDTO;

      await this.collection.doc(projectId).update({
        description,
        updatedAt: firestore.Timestamp.now(),
      });

      await Promise.all([
        this.clearProjectByIdCache(projectId),
        this.clearProjectBySlugCache(projectData.slug),
        this.clearWorkspaceProjectsCache(projectData.workspaceId),
      ]);

      return { type: 'success' } as const;
    } catch (error) {
      console.error(error);
      return { type: 'error', message: 'Failed to update description' } as const;
    }
  }

  public static async updateReplyInstruction(
    projectId: ProjectId,
    replyInstruction: string | null
  ) {
    try {
      const project = await this.collection.doc(projectId).get();

      if (!project.exists) {
        return { type: 'project_not_found' } as const;
      }

      const projectData = project.data() as ProjectDTO;

      await this.collection.doc(projectId).update({
        replyInstruction,
        updatedAt: firestore.Timestamp.now(),
      });

      await Promise.all([
        this.clearProjectByIdCache(projectId),
        this.clearProjectBySlugCache(projectData.slug),
        this.clearWorkspaceProjectsCache(projectData.workspaceId),
      ]);

      return { type: 'success' } as const;
    } catch (error) {
      console.error(error);
      return { type: 'error', message: 'Failed to update reply instruction' } as const;
    }
  }
}
