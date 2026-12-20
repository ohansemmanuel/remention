import { WorkflowContext } from '@upstash/workflow';
import { createWorkflow } from '@upstash/workflow/nextjs';
import { AtpAgent } from '@atproto/api';
import { SocialTokenService } from '@app/domains/Social/Social.service';
import { BlueskyToken } from '@app/domains/Social/Social.types/SocialToken';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { Logger } from 'tslog';
import { blueskyPostWorkflowPayloadSchema } from './types';

const logger = new Logger({ name: 'bluesky-post-workflow' });

const blueskyPostWorkflowHandler = async (context: WorkflowContext) => {
  /**
   * Step 1: Validate payload data
   */
  const validatedPayload = await context.run('Validate payload data', async () => {
    console.log('Validating Bluesky post workflow payload', {
      payload: context.requestPayload,
    });

    const validationResult = blueskyPostWorkflowPayloadSchema.safeParse(context.requestPayload);

    if (!validationResult.success) {
      console.error('Invalid Bluesky post workflow payload', {
        errors: validationResult.error.issues,
        data: context.requestPayload,
      });

      return {
        errors: validationResult.error.issues,
        data: null,
      };
    }

    const payload = validationResult.data;

    return {
      data: payload,
      errors: null,
    };
  });

  if (validatedPayload.errors) {
    console.error('Payload validation failed, cancelling workflow');
    await context.cancel();
    return;
  }

  if (!validatedPayload.data) {
    console.error('No payload data available, cancelling workflow');
    await context.cancel();
    return;
  }

  const { replyToPostUri, content, projectId, workspaceId, platformUserId } = validatedPayload.data;

  /**
   * Step 2: Post directly to Bluesky
   */
  await context.run('post-to-bluesky', async () => {
    logger.info('Starting Bluesky post workflow', {
      platformUserId,
      replyToPostUri,
      contentLength: content.length,
    });

    try {
      // Get Bluesky credentials
      const token = await SocialTokenService.getToken({
        projectId: projectId as ProjectId,
        workspaceId: workspaceId as WorkspaceId,
        platform: 'bsky',
        platformUserId,
      });

      if (!token) {
        throw new Error(`No Bluesky credentials found for user ${platformUserId}`);
      }

      // Type assertion to ensure we have a BlueskyToken
      const blueskyToken = token as BlueskyToken;

      // Initialize AT Protocol agent
      const agent = new AtpAgent({
        service: 'https://bsky.social',
      });

      // Login with stored credentials
      await agent.login({
        identifier: blueskyToken.handle,
        password: blueskyToken.appPassword,
      });

      // Extract post URI and CID from the URL
      let postUri: string;
      let parentCid: string;
      let rootCid: string;

      try {
        if (replyToPostUri.startsWith('at://')) {
          // Direct URI format
          postUri = replyToPostUri;

          // Get post details to extract CID
          const postResponse = await agent.app.bsky.feed.getPostThread({
            uri: postUri,
          });

          if (!postResponse.data.thread?.post) {
            throw new Error('Post not found');
          }

          const { post } = postResponse.data.thread;
          parentCid = (post as any).cid;

          // For replies, we need both parent and root
          if ((post as any).record && 'reply' in (post as any).record) {
            // This is a reply, so we need the root post
            const rootPost = (post as any).record.reply?.root;
            if (rootPost) {
              rootCid = rootPost.cid;
            } else {
              rootCid = parentCid; // Fallback to parent if root not found
            }
          } else {
            // This is a top-level post, so root = parent
            rootCid = parentCid;
          }
        } else {
          // Extract handle and post ID from URL
          const urlMatch = replyToPostUri.match(/bsky\.app\/profile\/([^/]+)\/post\/([^/?]+)/);
          if (!urlMatch) {
            throw new Error('Invalid Bluesky URL format');
          }
          const [, postHandle, postId] = urlMatch;

          // Get the post details to extract the actual URI and CID
          const postResponse = await agent.app.bsky.feed.getPostThread({
            uri: `at://${postHandle}/app.bsky.feed.post/${postId}`,
          });

          if (!postResponse.data.thread?.post) {
            throw new Error('Post not found');
          }

          const { post } = postResponse.data.thread;
          postUri = (post as any).uri;
          parentCid = (post as any).cid;

          // For replies, we need both parent and root
          if ((post as any).record && 'reply' in (post as any).record) {
            // This is a reply, so we need the root post
            const rootPost = (post as any).record.reply?.root;
            if (rootPost) {
              rootCid = rootPost.cid;
            } else {
              rootCid = parentCid; // Fallback to parent if root not found
            }
          } else {
            // This is a top-level post, so root = parent
            rootCid = parentCid;
          }
        }
      } catch (error) {
        logger.error('Failed to get post details for reply', {
          replyToPostUri,
          error: error instanceof Error ? error.message : String(error),
        });
        throw new Error('Failed to get post details for reply.');
      }

      // Post the reply using createRecord
      await agent.com.atproto.repo.createRecord({
        repo: blueskyToken.handle,
        collection: 'app.bsky.feed.post',
        record: {
          text: content,
          reply: {
            parent: {
              uri: postUri,
              cid: parentCid,
            },
            root: {
              uri: postUri,
              cid: rootCid,
            },
          },
          createdAt: new Date().toISOString(),
        },
      });

      logger.info('Successfully posted Bluesky reply', {
        platformUserId,
        postUri: replyToPostUri,
      });

      return {
        success: true,
        content,
        postUri: replyToPostUri,
      };
    } catch (error) {
      logger.error('Failed to post Bluesky reply', {
        error: error instanceof Error ? error.message : 'Unknown error',
        platformUserId,
      });
      throw error;
    }
  });
};

export const blueskyPostWorkflow = createWorkflow(blueskyPostWorkflowHandler);
