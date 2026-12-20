import { z } from 'zod';
import dedent from 'dedent';
import { generateObject } from 'ai';

import { getModel } from '@app/utils/ai/models';

const classificationSchema = z.object({
  result: z.enum(['promotional', 'organic']),
});

/**
 * Classifies a post's content as promotional or organic (posting memory).
 */
export const classifyMemoryContent = async ({ content }: { content: string }) => {
  const system = dedent`You are a content classifier specialized in identifying promotional vs organic content for social media posts.

    Your task is to classify content as either "promotional" or "organic" based on these criteria:

    PROMOTIONAL content includes:
    - Direct product/service advertisements or recommendations
    - Self-promotion of brands, websites, or personal projects
    - Marketing messages or sales pitches
    - Content that aims to drive traffic to external sites
    - Affiliate marketing or sponsored content
    - Posts containing obvious commercial intent
    - Content promoting specific tools, services, or products for business gain (e.g. "use this tool to grow your business")

    ORGANIC content includes:
    - Genuine discussions and conversations
    - Helpful answers and advice without commercial intent
    - Personal opinions and experiences shared naturally
    - Educational content without promotional purpose
    - Community participation and engagement
    - Questions seeking help or information
    - Casual sharing of experiences or thoughts

    IMPORTANT:
    - Respond with ONLY "promotional" or "organic" - no other text
    - When in doubt, lean towards "organic" as the safer classification
    - Consider the overall intent rather than just the presence of brand names`;

  const prompt = dedent`Classify this content:
      <content>
      ${content}
      </content>`;

  const { object } = await generateObject({
    system,
    prompt,
    model: getModel('default'),
    schema: classificationSchema,
    temperature: 0.1, // Lower temperature for more consistent classification
    maxOutputTokens: 10, // Very short output needed
  });

  return object.result;
};
