import { z } from 'zod';
import dedent from 'dedent';
import { generateObject } from 'ai';
import { cluster, parallel } from 'radash';

import { getModel } from '@app/utils/ai/models';
import { getOptionalNumberEnv } from '@app/utils/getNumberEnv';
import { getClassificationProviderOptions } from '@app/utils/ai/classificationOptions';
import { Project } from '@app/domains/Project/Project.types/Project';
import { Keyword } from '@app/domains/Keyword/Keyword.types/Keyword';

import { Mention, MentionRelevance, MentionWithRelevance } from '../Mention.types/Mention';
import { extractProjectDescriptionForPrompt } from '../Mention.utils/extractProjectDescriptionForPrompt';

const enrichedMentionSchema = z.object({
  url: z.string().describe('The original URL of the post'),
  rating: z.enum(['high', 'medium', 'low']).describe('The rating of the post'),
  reason: z.string().max(300).describe('The reason for the rating'),
});

type Params = {
  mentions: Mention[];
  keyword: Keyword;
  project: Project;
};

type Result = MentionWithRelevance[];

type AIEnrichedMention = z.infer<typeof enrichedMentionSchema>;

const BATCH_SIZE = 10;

/**
 * `MENTION_RATING_TEXT_MAX_CHARACTERS` caps how much of each post's text is sent
 * for rating. Unset (the default) sends the full text.
 */
const truncateForRating = (text: string) => {
  const maxCharacters = getOptionalNumberEnv('MENTION_RATING_TEXT_MAX_CHARACTERS');

  return maxCharacters && text.length > maxCharacters ? text.slice(0, maxCharacters) : text;
};

const RATING_SCORES = {
  high: 3,
  medium: 2,
  low: 1,
} as const;

// Remove trailing slashes and normalize to lowercase
const normalizeUrl = (url: string): string => {
  try {
    return url.trim().toLowerCase().replace(/\/+$/, '');
  } catch (e) {
    return url;
  }
};

const processMentionsBatch = async (
  mentions: { title: string; text: string; url: string }[],
  project: Project,
  keyword: Keyword
): Promise<AIEnrichedMention[]> => {
  const { object: enrichedMentions } = await generateObject({
    model: getModel('rating'),
    schema: z.array(enrichedMentionSchema),
    temperature: 0,
    providerOptions: getClassificationProviderOptions(),
    system: dedent`
      <role>
          You are an expert social media analyst who evaluates social media posts to identify business opportunities, engagement potential and relevance to a given business's project and keyword.
      </role>
      <instructions>
          You'll be given an array of social media posts, the business's project details, a keyword to evaluate for, an optional search query that describes the user's search intent, and an optional user-defined rating focus.
           
          Each social media post will have the following structure:
          {
            title: string;   // The post's title or headline
            text: string;    // The main content/body of the post
            url: string;     // The URL where the post can be found
          }

          <task>
            1. Evaluate each post in the list individually against the user's project and keyword.
            2. Then decide if the business should engage with the post and assign a "high", "medium" or "low" rating.

            - high: Strong engagement potential with clear business value.
            - medium: Moderate opportunity for meaningful interaction.
            - low: Limited relevance or engagement potential.

            3. If a user provides a rating focus, use this hierarchy to evaluate the post:
              - First evaluate against the custom rating focus criteria
              - Then evaluate the post's general relevance to the project/keyword
              - Finally, combine both factors - a post must satisfy both the rating focus AND have clear project/keyword relevance to receive a high rating
          </task>
          
          
          <response_format>
            Format your response as an array of objects with the following schema:
            <example_valid_output>
            [
              {
                url: "https://x.com/example/status/123",
                rating: "high",
                reason: "Strong engagement potential with clear business value for the project."
              },
              {
                url: "https://reddit.com/r/example/comments/456",
                rating: "medium",
                reason: "Moderate opportunity for meaningful interaction."
              }
            ]
            </example_valid_output>
            
          <additional_guidelines>
            - Evaluate each post independently. Do not mix up or mismatch relevance assessments between different posts.
            - If a post has insufficient details, or if you're confused, rate lower
            - Keep the reason field between 100-150 characters. This provides enough detail while maintaining conciseness.
            - When evaluating posts, analyze only the title and text content. The URL field should only be used to populate the output. 
          </additional_guidelines>
      </instructions>
      `,
    prompt: dedent`
        <posts>
          ${JSON.stringify(mentions)}
        </posts>

        <project>
          <name>${project.name}</name>
          <url>${project.url}</url>
          <short_description>${extractProjectDescriptionForPrompt(
            project.description
          )}</short_description>
        </project>

        <keyword>
          ${keyword.value}
        </keyword>

        ${keyword.query ? `<search_query>${keyword.query}</search_query>` : ''}
          
        ${keyword.ratingFocus ? `<rating_focus>${keyword.ratingFocus}</rating_focus>` : ''}
     `,
  });

  return enrichedMentions;
};

export const enrichMentionsAgent = async (params: Params): Promise<Result> => {
  console.log('Enriching mentions', {
    keyword: params.keyword.value,
    project: params.project.name,
    mentionsLen: params.mentions.length,
    ratingFocus: params.keyword.ratingFocus,
  });

  if (params.mentions.length === 0) {
    return [];
  }

  const uniqueLLMInputMentions = Object.values(
    params.mentions.reduce(
      (acc, mention) => ({
        ...acc,
        [normalizeUrl(mention.url)]: {
          title: mention.title,
          text: truncateForRating(mention.text),
          url: normalizeUrl(mention.url),
        },
      }),
      {} as Record<string, { title: string; text: string; url: string }>
    )
  );

  console.debug('Unique LLM input mentions parsed', {
    uniqueLLMInputLen: uniqueLLMInputMentions.length,
  });

  // Split mentions into batches
  const mentionBatches = cluster(uniqueLLMInputMentions, BATCH_SIZE);

  /**
   * Process all batches, failing if any batch fails
   */
  const enrichedMentions = (
    await parallel(5, mentionBatches, (batch) =>
      processMentionsBatch(batch, params.project, params.keyword)
    )
  ).flat();

  // Create a map of enriched data by URL for easy lookup
  const enrichedDataByUrl = enrichedMentions.reduce(
    (acc, mention) => ({
      ...acc,
      [normalizeUrl(mention.url)]: {
        rating: mention.rating,
        reason: mention.reason,
      },
    }),
    {} as Record<string, { rating: 'high' | 'medium' | 'low'; reason: string }>
  );

  // Return only mentions that have enriched data, and log warnings for those that don't
  const resultMentions: Result = [];
  const processedUrls = new Set<string>();

  params.mentions.forEach((mention) => {
    const normalizedUrl = normalizeUrl(mention.url);
    const enrichedData = enrichedDataByUrl[normalizedUrl];

    if (enrichedData && !processedUrls.has(normalizedUrl)) {
      const relevance: MentionRelevance = {
        rating: enrichedData.rating,
        reason: enrichedData.reason,
        ratingScore: RATING_SCORES[enrichedData.rating],
      };

      resultMentions.push({
        ...mention,
        relevance,
      });

      processedUrls.add(normalizedUrl);
    } else if (!enrichedData) {
      console.warn('Skipping mention with missing enriched data', {
        url: mention.url,
        normalizedUrl,
      });
    } else {
      console.warn('Skipping duplicate mention', {
        url: mention.url,
        normalizedUrl,
      });
    }
  });

  console.log('Mentions enrichment completed', {
    originalCount: params.mentions.length,
    returnedCount: resultMentions.length,
    filteredCount: params.mentions.length - resultMentions.length,
    duplicatesSkipped: processedUrls.size - resultMentions.length,
  });

  return resultMentions;
};
