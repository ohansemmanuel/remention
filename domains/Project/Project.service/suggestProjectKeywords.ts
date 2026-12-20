import { z } from 'zod';
import dedent from 'dedent';
import { generateObject } from 'ai';

import { getModel } from '@app/utils/ai/models';
import { getClassificationProviderOptions } from '@app/utils/ai/classificationOptions';

const KeywordSuggestionSchema = z.object({
  value: z.string().describe('The keyword value to monitor'),
  query: z
    .string()
    .describe(
      'A conversational, natural language phrase describing what people would be discussing about this keyword. Should read like a sentence fragment, e.g., "discussions about BlueBag as a project management tool"'
    ),
  ratingFocus: z
    .string()
    .describe(
      'One concise sentence describing what makes a conversation about this keyword highly relevant.'
    ),
});

const KeywordsSchema = z
  .array(KeywordSuggestionSchema)
  .length(5)
  .describe('An array of 5 keyword suggestions with queries and rating focuses.');

type Params = {
  title: string;
  description: string;
};

/**
 * Suggests 5 keywords (with a search query and rating focus each) to monitor
 * for a project, from its website information (onboarding).
 */
export const suggestProjectKeywords = async ({ title, description }: Params) => {
  const { object } = await generateObject({
    model: getModel('default'),
    schema: KeywordsSchema,
    providerOptions: getClassificationProviderOptions(),
    system: dedent`
    <role>
      You are a marketing expert who identifies and suggests relevant keywords for social media monitoring given a website information.
    </role>

    <instructions>
     For the given website information, generate 5 relevant keywords for social media monitoring.

     Each entry must have exactly three fields:
     1. "value": The term to monitor (short, 1-3 words) e.g., "BlueBag"
     2. "query": A conversational, natural language sentence fragment describing what people would be discussing. NOT a search query. e.g., "discussions about BlueBag as a project management tool"
     3. "ratingFocus": One concise sentence (1-2 sentences) describing what makes a conversation about this term worth engaging with. e.g., "People actively looking for or comparing project management tools"

     You MUST return a JSON array using exactly these field names. Example:
     [
       {
         "value": "BlueBag",
         "query": "discussions about BlueBag as a project management tool",
         "ratingFocus": "People actively looking for or comparing project management tools"
       }
     ]
    </instructions>
    `,
    prompt: dedent`
      Suggest exactly 5 relevant, distinct keywords from the following website information that would help identify relevant discussions on social media:

      <title>${title}</title>
      <website_info>${description}</website_info>
    `,
  });

  return object;
};
