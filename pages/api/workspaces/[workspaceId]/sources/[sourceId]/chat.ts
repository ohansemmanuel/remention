import {
  tool,
  UIMessage,
  streamText,
  convertToModelMessages,
  pipeUIMessageStreamToResponse,
} from 'ai';
import dedent from 'dedent';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';
import { array, mixed, object, string, ValidationError } from 'yup';

import { getModel } from '@app/utils/ai/models';
import {
  trimChatMessages,
  enforceAiRateLimit,
  AI_DEFAULT_MAX_OUTPUT_TOKENS,
  CHAT_MESSAGE_TOO_LARGE_MESSAGE,
} from '@app/utils/aiRequestLimits';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { sendServerProductAnalytics } from '@app/utils/sendServerProductAnalytics';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { checkSourceAccess } from '@app/domains/Sources/Sources.utils/checkSourceAccess';
import { executeSourceSearchTool } from '@app/domains/Chat/Chat.tools/sourceSearch/execute';
import { sourceSearchToolDescription } from '@app/domains/Chat/Chat.tools/sourceSearch/description';
import { sourceSearchToolInputSchema } from '@app/domains/Chat/Chat.tools/sourceSearch/inputSchema';
import { sourceSearchToolOutputSchema } from '@app/domains/Chat/Chat.tools/sourceSearch/outputSchema';
import { securityGuidelinesPrompt } from '@app/prompts/securityGuidelinesPrompt';

const log = new Logger({ name: 'source-chat-api' });

export const maxDuration = 30; // Allow streaming responses up to 30 seconds

const sourceChatBodySchema = object({
  sourceId: string().required('Please pass a valid source ID'),
  workspaceId: string().required('Please pass a valid workspace ID'),
  projectId: string().required('Please pass a valid project ID'),
  sourceTitle: string().required('Please pass a valid source title'),
  messages: array(mixed()).required('Please pass valid messages'),
});

const post = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  const { body, query } = req;
  const sourceId = query.sourceId as SourceId;
  const workspaceId = query.workspaceId as WorkspaceId;

  try {
    const validatedBody = await sourceChatBodySchema.validate({
      ...body,
      sourceId,
      workspaceId,
    });

    const access = await checkSourceAccess({
      userId,
      sourceId: validatedBody.sourceId,
      projectId: validatedBody.projectId,
      workspaceId: validatedBody.workspaceId,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    // Bound the history sent to the model: newest messages first, within count/size caps
    const chatMessages = trimChatMessages(validatedBody.messages);

    if (!chatMessages) {
      return res.status(400).json({ message: CHAT_MESSAGE_TOO_LARGE_MESSAGE });
    }

    const latestMsg = validatedBody.messages[validatedBody.messages.length - 1];

    const userQuestion =
      typeof latestMsg === 'object' &&
      latestMsg !== null &&
      'content' in latestMsg &&
      typeof latestMsg.content === 'string'
        ? latestMsg.content
        : '';

    sendServerProductAnalytics.trackSourceChat({
      userId,
      properties: {
        sourceId: validatedBody.sourceId as SourceId,
        projectId: validatedBody.projectId as ProjectId,
        workspaceId: validatedBody.workspaceId as WorkspaceId,
        latestMsg: userQuestion,
      },
    });

    const systemPrompt = dedent`<assistant>
      <role>You are an AI assistant helping users understand and explore information from a specific source: "${validatedBody.sourceTitle}"</role>

      ${securityGuidelinesPrompt}

      <responsibilities>
        <item>Answer questions based on the source content by searching it using the available tool</item>
        <item>Provide accurate, helpful information from the source</item>
        <item>Acknowledge when information is not available in the source</item>
        <item>Maintain a helpful and conversational tone</item>
      </responsibilities>

      <guidance>
        You have access to a "search_source" tool that allows you to search through the source content. 
        
        When a user asks a question:
        1. Use the search_source tool with a relevant search query to find information in the source
        2. Base your answer on the content returned by the tool
        3. If the tool returns no results, let the user know that the information isn't available in this source
        4. If the tool indicates a guardrail block, explain that you cannot search for that specific query due to safety guidelines
        5. Always use the tool to search before answering questions about the source content
        
        Be proactive in using the search tool - don't wait for explicit permission to search.
      </guidance>
    </assistant>`;

    const uiMessages = chatMessages as UIMessage[];
    const modelMessages = convertToModelMessages(uiMessages);

    const searchSourceTool = tool({
      description: sourceSearchToolDescription,
      inputSchema: sourceSearchToolInputSchema,
      outputSchema: sourceSearchToolOutputSchema,
      execute: async (input) =>
        executeSourceSearchTool({
          query: input.query,
          sourceId: validatedBody.sourceId as SourceId,
          workspaceId: validatedBody.workspaceId as WorkspaceId,
        }),
    });

    const result = streamText({
      temperature: 0.7,
      system: systemPrompt,
      messages: modelMessages,
      model: getModel('balanced'),
      maxOutputTokens: AI_DEFAULT_MAX_OUTPUT_TOKENS,
      tools: {
        searchSource: searchSourceTool,
      },
    });

    await sendServerProductAnalytics.flush();

    // eslint-disable-next-line @typescript-eslint/return-await -- piping errors must not reach the catch below, which writes a JSON response after headers are sent
    return pipeUIMessageStreamToResponse({
      response: res,
      stream: result.toUIMessageStream(),
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    log.error(error);

    if (error instanceof ValidationError) {
      return res.status(400).json({ message: error.message });
    }

    return res.status(500).json({ message: 'Internal server error' });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user || !user.id) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  const uid = user.id as UserId;

  if (!(await enforceAiRateLimit(res, uid))) {
    return undefined;
  }

  return post(req, res, uid);
}
