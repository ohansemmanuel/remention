import dedent from 'dedent';
import { streamText } from 'ai';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';
import { object, string, ValidationError } from 'yup';

import { getModel } from '@app/utils/ai/models';
import {
  enforceAiRateLimit,
  AI_DEFAULT_MAX_OUTPUT_TOKENS,
  AI_CHAT_MAX_TOTAL_CHARACTERS,
} from '@app/utils/aiRequestLimits';
import { runMiddleware } from '@app/utils/runMiddleware';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';

export const maxDuration = 30; // Allow streaming responses up to 30 seconds

const refinePromptBodySchema = object({
  currentPrompt: string()
    .max(AI_CHAT_MAX_TOTAL_CHARACTERS, 'The current prompt is too long')
    .optional(),
  userQuery: string()
    .max(AI_CHAT_MAX_TOTAL_CHARACTERS, 'Your request is too long')
    .required('Please provide a query to refine or create the prompt'),
});

const post = async (req: NextApiRequest, res: NextApiResponse) => {
  const { body } = req;

  try {
    const validatedBody = await refinePromptBodySchema.validate(body);
    const { currentPrompt, userQuery } = validatedBody;

    const systemPrompt = dedent`You are an expert prompt engineer who helps users create or refine prompts.
Your task is to either:
1. Create a new prompt based on the user's request, or
2. Refine and improve an existing prompt based on the user's feedback.

You should return ONLY the new or refined prompt, with no explanations, introductions, or commentary.
Do not repeat the original prompt or user query in your response. Do not return quotes around the string.
Focus on creating clear, effective, and well-structured prompts that will produce the best AI responses.`;

    const userMessage = currentPrompt
      ? `Here is my current prompt: "${currentPrompt}"\n\nPlease refine it based on this request: ${userQuery}`
      : `Please create a new prompt based on this request: ${userQuery}`;

    const result = streamText({
      model: getModel('balanced'),
      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: userMessage,
        },
      ],
      temperature: 0.7,
      maxOutputTokens: AI_DEFAULT_MAX_OUTPUT_TOKENS,
      onError: (error) => {
        console.error(error);
      },
    });

    // Pages Router handlers can't return a Web `Response`: pipe the stream into `res` instead
    // eslint-disable-next-line @typescript-eslint/return-await -- piping errors must not reach the catch below, which writes a JSON response after headers are sent
    return result.pipeUIMessageStreamToResponse(res);
  } catch (error) {
    console.error(error);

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

  if (!(await enforceAiRateLimit(res, user.id))) {
    return undefined;
  }

  return post(req, res);
}
