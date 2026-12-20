import dedent from 'dedent';
import { generateText } from 'ai';

import { getModel } from '@app/utils/ai/models';
import { getClassificationProviderOptions } from '@app/utils/ai/classificationOptions';

type Params = {
  name: string;
  title: string;
  rawText: string;
};

/**
 * Turns the raw text scraped from a project's website into a clean, plain-text
 * business description (onboarding).
 */
export const cleanProjectDescription = async ({ name, title, rawText }: Params) => {
  const { text } = await generateText({
    model: getModel('default'),
    providerOptions: getClassificationProviderOptions(),
    system: dedent`
      <system>
        <role>You are a precise content cleaner and marketing copywriter.</role>
        <cleanup>Remove URLs, markdown, navigation labels, legal disclaimers, cookie notices, and any extraneous website boilerplate from the given raw text.</cleanup>

        <goal>Using the provided inputs, produce a comprehensive yet concise end-to-end description of the business in professional prose.</goal>
        <constraints>
          <style>Concise, professional, factual; avoid marketing fluff.</style>
          <format>Output MUST be plain text only in 1 to 10 paragraphs. Do NOT include XML, JSON, markdown, lists, headings, quotes, tables, or code fences.</format>
          <paragraphSeparation>Use normal paragraph breaks. No leading or trailing whitespace.</paragraphSeparation>
        </constraints>
      </system>
    `,
    prompt: dedent`
      <project>
        <name>${name}</name>
        <title>${title}</title>

        <website_raw_text>
          ${rawText}
        </website_raw_text>

        <task>
          Write a detailed, human-readable summary in 10 paragraphs or fewer that covers:
          - what the business does and its value proposition
          - products/services and how they work
          - target customers/segments and their needs
          - business model and pricing if inferable
          - market positioning and differentiation
          - distribution/operations and channels if relevant
          - objectives, goals, and near-term priorities
        </task>
      </project>
    `,
  });

  return text;
};
