import { z } from 'zod';
import dedent from 'dedent';
import { generateObject } from 'ai';
import { firestore } from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';

import { redis } from '@app/utils/redis';
import { getModel } from '@app/utils/ai/models';
import { AI_DEFAULT_MAX_OUTPUT_TOKENS } from '@app/utils/aiRequestLimits';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { getTavilyClient } from '@app/utils/tavily';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { CustomToneId } from '../CustomTone.types/CustomToneId';
import { CustomToneDTO } from '../CustomTone.types/CustomToneDTO';
import { mapCustomToneDTO } from '../CustomTone.utils/mapCustomToneDTO';
import { createCustomToneId } from '../CustomTone.utils/createCustomToneId';

initializeFirebaseAdmin();

const customToneSchema = z.object({
  style: z
    .string()
    .describe(
      'A detailed style guide that describes each of the following aspects in detail:\n' +
        '- Overall tone and voice\n' +
        '- Sentence structure\n' +
        '- Word choice\n' +
        '- Unique stylistic elements\n' +
        '- Formatting\n' +
        '- Engagement techniques\n' +
        '- Target audience\n' +
        'Make sure the style is detailed and actionable enough that an AI system could consistently replicate this exact writing style.'
    ),
  name: z
    .string()
    .describe('A name for this writing style, no more than 2 words e.g., "Tech storyteller"'),
  summary: z
    .string()
    .describe(
      'A brief summary of this writing style e.g., "Deliver technical insights through pragmatic communication"'
    ),
  userExamples: z
    .array(z.string())
    .describe(
      'Select 3-5 representative examples from the provided text that best showcase this style'
    ),
});

export class CustomToneService {
  private static db = firestore();
  private static COLLECTION = 'custom_tones';

  private static async clearCustomTonesCache(projectId: ProjectId) {
    await redis.del(redisKeys.project.customTones(projectId));
  }

  private static async clearSingleCustomToneCache(customToneId: CustomToneId) {
    await redis.del(redisKeys.customTone.byId(customToneId));
  }

  /**
   *
   * @param text - text samples from the user e.g.,
   * copied from a website, article, etc.
   */
  static async createCustomToneFromText({
    text,
    projectId,
    workspaceId,
    createdBy,
  }: {
    text: string;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    createdBy: UserId;
  }) {
    const prompt = dedent`
      Analyze the following text to identify and describe the distinctive writing style.
      
      Extract a clear, instructive description that can be used to guide an AI to replicate this writing style.
      
      TEXT TO ANALYZE:
      ${text}
      
      Create a writing style guide with:
      1. A name for this writing style, no more than 2 words e.g., "Tech storyteller"
      
      2. A brief summary (no more than 12 words) of this writing style e.g., "Deliver technical insights through a conversational, insightful, and pragmatic communication approach"
      
      3. A comprehensive style guide that describes each of the following aspects in detail:
         - Overall tone and voice: Analyze whether the writing is formal or casual, authoritative or conversational. Describe the specific voice characteristics.
         - Sentence structure: Document the typical sentence length, complexity level, transition style, and use of active vs passive voice.
         - Word choice: Note the vocabulary level (technical vs simple), use of industry jargon, and emotional language patterns.
         - Unique stylistic elements: Identify any metaphors, humor, rhetorical devices or other distinctive writing techniques.
         - Formatting: Describe the typical paragraph length, use of lists/headers, and emphasis patterns.
         - Engagement techniques: Document how the writing engages readers through questions, examples, storytelling etc.
         - Target audience: Specify who the writing appears to be aimed at and how it addresses them.
         - Common phrases: List any recurring expressions, transitions or signature phrases.

      4. Select 3-5 representative examples from the provided text that best showcase this style
    `;

    const { object: customToneData } = await generateObject({
      prompt,
      output: 'object',
      system:
        'You are an expert writing style analyst who can identify distinctive patterns and characteristics in text.',
      model: getModel('default'),
      maxOutputTokens: AI_DEFAULT_MAX_OUTPUT_TOKENS,
      schema: customToneSchema,
      schemaDescription:
        'A custom tone with style, short description and user examples from the text',
    });

    const id = createCustomToneId();
    const dto: CustomToneDTO = {
      id,
      name: customToneData.name,
      style: customToneData.style,
      summary: customToneData.summary,
      userExamples: customToneData.userExamples,

      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),

      createdBy,
      projectId,
      workspaceId,
    };

    await this.db.collection(this.COLLECTION).doc(id).set(dto);
    await this.clearCustomTonesCache(projectId);

    return mapCustomToneDTO(dto);
  }

  static async createCustomToneFromArticleURLs({
    urls,
    projectId,
    workspaceId,
    createdBy,
  }: {
    urls: string[];
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    createdBy: UserId;
  }) {
    // Get contents from the URLs using Tavily (optional `toneFromUrls` feature)
    const data = await getTavilyClient('toneFromUrls').extract(urls, {
      includeImages: false,
      extractDepth: 'basic',
    });

    // Extract and combine raw content from successful results
    const combinedText = data.results
      .map((result) => result.rawContent)
      .filter(Boolean)
      .join('\n\n');

    if (!combinedText) {
      throw new Error('No valid content extracted from the provided URLs');
    }

    return this.createCustomToneFromText({
      text: combinedText,
      projectId,
      workspaceId,
      createdBy,
    });
  }

  static async getCustomTonesByProjectId(projectId: ProjectId) {
    const dataFn = async () => {
      const query = this.db.collection(this.COLLECTION).where('projectId', '==', projectId);
      const snapshot = await query.get();
      return snapshot.docs.map((doc) => mapCustomToneDTO(doc.data() as CustomToneDTO));
    };

    return wrapRedis(redisKeys.project.customTones(projectId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  static async getCustomToneById(customToneId: CustomToneId) {
    const dataFn = async () => {
      const doc = await this.db.collection(this.COLLECTION).doc(customToneId).get();

      return mapCustomToneDTO(doc.data() as CustomToneDTO);
    };

    return wrapRedis(redisKeys.customTone.byId(customToneId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
      skipCacheIfEmpty: 'id',
    });
  }

  /**
   * Like getCustomToneById, but resolves to null when the tone doesn't exist
   */
  static async findCustomToneById(customToneId: CustomToneId) {
    const doc = await this.db.collection(this.COLLECTION).doc(customToneId).get();

    return doc.exists ? mapCustomToneDTO(doc.data() as CustomToneDTO) : null;
  }

  static async updateCustomTone({
    customToneId,
    projectId,
    ...rest
  }: {
    customToneId: CustomToneId;
    projectId: ProjectId;
  } & Partial<Pick<CustomToneDTO, 'name' | 'style' | 'summary' | 'userExamples'>>) {
    const dto = await this.getCustomToneById(customToneId);

    const updates = {
      ...(rest.name ? { name: rest.name } : {}),
      ...(rest.style ? { style: rest.style } : {}),
      ...(rest.summary ? { summary: rest.summary } : {}),
      ...(rest.userExamples ? { userExamples: rest.userExamples } : {}),
    };

    const updatedDto = {
      ...dto,
      ...updates,
      createdAt: Timestamp.fromDate(new Date(dto.createdAt)),
      updatedAt: Timestamp.now(),
    };

    await this.db.collection(this.COLLECTION).doc(customToneId).set(updatedDto);

    await this.clearCustomTonesCache(projectId);

    return mapCustomToneDTO(updatedDto);
  }

  static async deleteCustomTone({
    customToneId,
    projectId,
  }: {
    customToneId: CustomToneId;
    projectId: ProjectId;
  }) {
    await this.db.collection(this.COLLECTION).doc(customToneId).delete();

    await Promise.all([
      this.clearCustomTonesCache(projectId),
      this.clearSingleCustomToneCache(customToneId),
    ]);
  }
}
