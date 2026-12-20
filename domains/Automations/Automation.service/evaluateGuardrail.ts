import { z } from 'zod';
import dedent from 'dedent';
import { generateObject } from 'ai';

import { getModel } from '@app/utils/ai/models';
import { getClassificationProviderOptions } from '@app/utils/ai/classificationOptions';
import { INITIAL_GUARDRAIL_SYSTEM_PROMPT } from '@app/domains/Automations/Automation.constants/guardrail';

const guardrailResultSchema = z.object({
  result: z.enum(['yes', 'no']),
  /**
   * For some reason the 2.0 flash model hallucinates and says "no" even when the answer is obviously a "yes"
   * Asking it to output a reason seems to help it avoid hallucinating.
   */
  reason: z
    .string()
    .describe(
      'A brief reason in active voice e.g., "Does not violate your guidelines" NOT "Does not violate the user\'s guidelines"'
    ),
});

type Params = {
  contextFromPreviousNodes: string;
  userPrompt: string;
  customSystemPrompt?: string;
};

/**
 * Evaluates the "Guardrail" automation node: does the input (previous nodes'
 * outputs) meet the user's criteria?
 */
export const evaluateGuardrail = async ({
  contextFromPreviousNodes,
  userPrompt,
  customSystemPrompt,
}: Params) => {
  const { object } = await generateObject({
    model: getModel('default'),
    schema: guardrailResultSchema,
    temperature: 0,
    providerOptions: getClassificationProviderOptions(),
    prompt: dedent`
        ${contextFromPreviousNodes}

        <prompt>
        ${userPrompt}
        </prompt>
      `,
    system: dedent`
        ${customSystemPrompt || INITIAL_GUARDRAIL_SYSTEM_PROMPT}

        <workflow_context>
        You are part of an automated workflow system.

        You are evaluating:
        1. Based on the user's guardrail criteria
        2. Previous nodes' outputs in the workflow (if any)
        </workflow_context>

        <response_format>
        Format your response as an object with the following fields:
        - result: 'yes' or 'no'
        - reason: string (a brief reason in active personable voice)
        <example_valid_output>
        {
          "result": "yes",
          "reason": "..."
        }
        </example_valid_output>
        </response_format>
      `,
  });

  return object;
};
