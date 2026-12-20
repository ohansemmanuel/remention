import {
  tool,
  UIMessage,
  streamText,
  ModelMessage,
  convertToModelMessages,
  pipeUIMessageStreamToResponse,
} from 'ai';
import dedent from 'dedent';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';
import { array, mixed, number, object, string, ValidationError } from 'yup';

import { getModelForTier } from '@app/utils/ai/models';
import {
  trimChatMessages,
  enforceAiRateLimit,
  AI_DEFAULT_MAX_OUTPUT_TOKENS,
  CHAT_MESSAGE_TOO_LARGE_MESSAGE,
} from '@app/utils/aiRequestLimits';
import { INSUFFICIENT_CREDITS_FOR_AI_REPLY_ERROR } from '@app/constants/credits';
import { assertNever } from '@app/utils/assertNever';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { ChatModel } from '@app/domains/Chat/Chat.types/ChatModel';
import { MentionService } from '@app/domains/Mention/Mention.service';
import { mentionChatUserPrompt } from '@app/prompts/mentionChatUserPrompt';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { mentionChatSystemPrompt } from 'prompts/mentionChatSystemPrompt';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { CustomToneService } from '@app/domains/CustomTone/CustomTone.service';
import { getWebSearchTool } from '@app/domains/Chat/Chat.tools/webSearch/tool';
import { isTonePreset } from '@app/domains/CustomTone/CustomTone.utils/isTonePreset';
import { EnrichedMentionDTO } from '@app/domains/Mention/Mention.types/Mention';
import { getToneInstructions } from '@app/domains/Reply/Reply.utils/getToneInstructions';
import { getMentionContent } from '@app/domains/Mention/Mention.utils/getMentionContent';
import { isCustomToneId } from '@app/domains/CustomTone/CustomTone.utils/isCustomToneId';
import { executeSourceSearchTool } from '@app/domains/Chat/Chat.tools/sourceSearch/execute';
import { getCustomToneInstructions } from '@app/domains/Reply/Reply.utils/getCustomToneInstructions';
import { sourceSearchToolDescription } from '@app/domains/Chat/Chat.tools/sourceSearch/description';
import { sourceSearchToolInputSchema } from '@app/domains/Chat/Chat.tools/sourceSearch/inputSchema';
import { sourceSearchToolOutputSchema } from '@app/domains/Chat/Chat.tools/sourceSearch/outputSchema';
import { UserId } from '@app/domains/User/User.types/UserId';
import { CreditService } from '@app/domains/Credits/Credits.service/CreditService';
import { CREDIT_OPERATION_TYPES } from '@app/domains/Credits/Credits.types/CreditTypes';
import { calculateAIReplyCreditCost } from '@app/domains/Reply/Reply.utils/calculateAIReplyCreditCost';
import { UserActivationService } from '@app/domains/User/User.service/UserActivationService';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

export const maxDuration = 30; // Allow streaming responses up to 30 seconds

const generateTextBodySchema = object({
  tone: string().optional(),
  characterLimit: number().optional().default(280),
  url: string().required('Please pass a valid post url'),
  keywordId: string().required('Please pass a valid keyword ID'),
  messages: array(mixed()).required('Please pass valid messages'),
  model: mixed<ChatModel>().oneOf(['min', 'medium', 'max']).required('Please pass a valid model'),
  tools: array(mixed<'web_search' | 'sources'>().oneOf(['web_search', 'sources']))
    .optional()
    .default([]),
});

const logger = new Logger({ name: 'ai/mention-chat' });

/**
 * Instructions for a preset tone or one of the project's custom tones.
 * A custom tone that doesn't exist or belongs to another project (e.g. a tone the
 * browser remembered from another project) falls back to the neutral tone: another
 * project's tone is never used.
 */
const getProjectToneInstructions = async (tone: string | undefined, projectId: ProjectId) => {
  if (!tone) {
    return getToneInstructions('neutral');
  }

  if (isTonePreset(tone)) {
    return getToneInstructions(tone);
  }

  if (!isCustomToneId(tone)) {
    logger.error(`Invalid custom tone ID: ${tone}`);

    return getToneInstructions('neutral');
  }

  const customTone = await CustomToneService.findCustomToneById(tone);

  if (!customTone || customTone.projectId !== projectId) {
    logger.warn('Custom tone not found in project, using the neutral tone', { tone, projectId });

    return getToneInstructions('neutral');
  }

  return getCustomToneInstructions(customTone);
};

const post = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  const { body } = req;

  try {
    const validatedBody = await generateTextBodySchema.validate(body);

    // Bound the history sent to the model: newest messages first, within count/size caps
    const chatMessages = trimChatMessages(validatedBody.messages);

    if (!chatMessages) {
      return res.status(400).json({ message: CHAT_MESSAGE_TOO_LARGE_MESSAGE });
    }

    let mention: EnrichedMentionDTO;
    let projectId: ProjectId;

    {
      const mentionResult = await MentionService.getMentionByKeywordIdAndIdOrUrl({
        idOrUrl: validatedBody.url,
        keywordId: validatedBody.keywordId,
      });

      switch (mentionResult.type) {
        case 'mention_not_found':
          return res.status(404).json({ message: 'Mention not found' });

        case 'success':
          break;

        default:
          return assertNever(mentionResult);
      }

      mention = mentionResult.data;
      projectId = mentionResult.data.projectId;
    }

    // The mention's project decides whose credits and sources are used
    const projectAccess = await WorkspaceAccessService.checkProjectAccess({ userId, projectId });

    if (projectAccess.type !== 'success') {
      logger.warn('Mention chat access denied', { projectId, reason: projectAccess.type });

      return sendAccessError(res, projectAccess);
    }

    const { project } = projectAccess;

    const toneInstructions = await getProjectToneInstructions(validatedBody.tone, projectId);

    // Calculate credits needed based on model tier and tools
    const creditsNeeded = calculateAIReplyCreditCost(
      validatedBody.model,
      validatedBody.tools
        ? validatedBody.tools.filter((t): t is 'web_search' | 'sources' => t !== undefined)
        : []
    );

    // Reserve credits before streaming starts
    const reservationResult = await CreditService.reserveCreditsForOperation({
      workspaceId: project.workspaceId,
      creditsAmount: creditsNeeded,
      operationType: CREDIT_OPERATION_TYPES.AI_REPLY_GENERATION,
      context: {
        projectId: project.id as ProjectId,
        mentionId: 'id' in mention ? mention.id : undefined,
      },
    });

    if (!reservationResult.success) {
      logger.warn('Insufficient credits for AI reply', {
        workspaceId: project.workspaceId,
        creditsNeeded,
        reason: reservationResult.reason,
      });

      return res.status(402).json({
        message: INSUFFICIENT_CREDITS_FOR_AI_REPLY_ERROR,
        creditsNeeded,
        creditsAvailable: reservationResult.balance?.total || 0,
      });
    }

    const { operationId } = reservationResult;

    const { title, content } = getMentionContent(mention);

    const modelMessages = convertToModelMessages(chatMessages as UIMessage[]);

    const getUserPreferences = (): ModelMessage => ({
      role: 'user',
      content: [
        {
          type: 'text',
          text: dedent`
              <preferences>
                <max_character_limit>${validatedBody.characterLimit}</max_character_limit>
                <tone>${toneInstructions}</tone>
                ${
                  project.replyInstruction &&
                  `<reply_instruction>${project.replyInstruction}</reply_instruction>`
                }
                ${
                  validatedBody.tools && validatedBody.tools.length > 0
                    ? `<tools>${`Please use the following tools: ${validatedBody.tools.join(
                        ', '
                      )}`}</tools>`
                    : ''
                }
              </preferences>
            `,
        },
      ],
    });

    const messages: ModelMessage[] = [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: mentionChatUserPrompt({
              project: {
                name: project.name,
                description: project.description ?? 'NA',
              },
              post: { title, body: content ?? 'NA', platform: mention.platform },
            }),
          },
        ],
      },
      ...modelMessages.slice(0, -1),
      getUserPreferences(),
      ...modelMessages.slice(-1),
    ];

    try {
      const result = streamText({
        topP: 1,
        messages,
        temperature: 0,
        system: mentionChatSystemPrompt,
        model: getModelForTier(validatedBody.model),
        maxOutputTokens: AI_DEFAULT_MAX_OUTPUT_TOKENS,
        providerOptions: {
          google: {
            thinkingConfig: {
              includeThoughts: true,
            },
          },
        },
        tools: {
          ...(validatedBody.tools?.includes('web_search') && {
            webSearch: getWebSearchTool({
              mode: 'advanced',
              systemPrompt: mentionChatSystemPrompt,
            }),
          }),
          ...(validatedBody.tools?.includes('sources') && {
            searchSource: tool({
              description: sourceSearchToolDescription,
              inputSchema: sourceSearchToolInputSchema,
              outputSchema: sourceSearchToolOutputSchema,
              execute: async (input) =>
                executeSourceSearchTool({
                  query: input.query,
                  workspaceId: project.workspaceId,
                  projectId: project.id as ProjectId,
                }),
            }),
          }),
        },
        onFinish: async () => {
          await CreditService.confirmCreditReservation(project.workspaceId, operationId);
          logger.info('AI reply generated successfully, credits confirmed', {
            workspaceId: project.workspaceId,
            operationId,
            creditsUsed: creditsNeeded,
          });

          UserActivationService.trackMentionReplyGeneration(userId, {
            toneUsed: validatedBody.tone ?? 'default',
            platform: mention.platform,
            projectId: project.id as ProjectId,
            projectName: project.name,
          }).catch((err) => logger.warn('Failed to track reply generation activation', { err }));
        },
      });

      // eslint-disable-next-line @typescript-eslint/return-await -- piping errors must not reach the catch below, which writes a JSON response after headers are sent
      return pipeUIMessageStreamToResponse({
        response: res,
        stream: result.toUIMessageStream({
          sendReasoning: true,
        }),
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        },
      });
    } catch (streamError) {
      // Refund credits on failure
      await CreditService.refundCreditReservation(
        project.workspaceId,
        operationId,
        streamError instanceof Error ? streamError.message : 'Unknown error'
      );

      logger.error('AI reply generation failed, credits refunded', {
        workspaceId: project.workspaceId,
        operationId,
        error: streamError,
      });

      throw streamError;
    }
  } catch (error) {
    logger.error(error);

    if (error instanceof ValidationError) {
      return res.status(400).json({ message: error.message });
    }

    return res.status(500).json({ message: 'Internal server error' });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    logger.error('Method not allowed', { method: req.method });

    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user || !user.id) {
    logger.error('Unauthorized', { user });

    return res.status(401).json({ message: 'Unauthorized' });
  }

  if (!(await enforceAiRateLimit(res, user.id))) {
    return undefined;
  }

  return post(req, res, user.id as UserId);
}
