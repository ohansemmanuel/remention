import emojiRegex from 'emoji-regex';
import { firestore } from 'firebase-admin';
import { Timestamp } from 'firebase-admin/firestore';

import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { validateEnv } from '@app/utils/validateEnv';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { isFeatureEnabled, logFeatureDisabledOnce } from '@app/utils/features';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { HumaniserId } from '../Humaniser.types/HumaniserId';
import { HumaniserDTO } from '../Humaniser.types/HumaniserDTO';
import { mapHumaniserDTO } from '../Humaniser.utils/mapHumaniserDTO';
import { createHumaniserId } from '../Humaniser.utils/createHumaniserId';

export class HumaniserService {
  private static db = firestore();
  private static collection = this.db.collection('humaniser');

  private static async clearHumaniserCache(humaniserId: HumaniserId) {
    await redis.del(redisKeys.humaniser.byId(humaniserId));
  }

  private static readonly abbreviationMap = new Map([
    ['TBH', 'tbh'],
    ['LOL', 'lol'],
    ['FYI', 'fyi'],
    ['IMO', 'imo'],
    ['IMHO', 'imho'],
    ['IDK', 'idk'],
    ['IDC', 'idc'],
    ['BTW', 'btw'],
    ['BFF', 'bff'],
    ['OMG', 'omg'],
  ]);

  private static readonly abbreviationRegex = new RegExp(
    `\\b(${Array.from(this.abbreviationMap.keys()).join('|')})\\b`,
    'gi'
  );

  private static readonly phrasesToReplace = new Map([
    [
      'is key',
      [
        'plays a crucial role',
        'makes all the difference',
        'lays the groundwork',
        'is at the heart of it',
      ],
    ],
    // Future phrases can be added here:
    // ['another phrase', ['alternative1', 'alternative2', 'alternative3']],
  ]);

  private static lowercaseCommonAbbreviations(text: string) {
    return text.replace(this.abbreviationRegex, (match) => {
      return this.abbreviationMap.get(match.toUpperCase()) || match.toLowerCase();
    });
  }

  private static readonly emojiRegex = emojiRegex();

  private static removeEmojis(text: string) {
    return text
      .replace(this.emojiRegex, '') // Remove emojis
      .replace(/[ \t]+/g, ' ') // Collapse multiple spaces/tabs to single space
      .replace(/[ \t]+\n/g, '\n') // Remove trailing spaces before newlines
      .replace(/\n[ \t]+/g, '\n') // Remove leading spaces after newlines
      .trim();
  }

  private static removeNeedlessPunctuation(text: string) {
    return text
      .replace(/\.$/g, '') // Remove period at end of sentence
      .replace(/!$/g, '') // Remove exclamation mark at end of sentence
      .replace(/;/g, ',') // Replace semicolons with commas
      .replace(/:(?!\/\/)/g, ',') // Replace colons with commas, but not those followed by // (to preserve URLs)
      .replace(/\s*[—–]\s*/g, ', ') // Replace long dashes (em dash and en dash) with commas, handling surrounding spaces
      .replace(/[ \t]+/g, ' ') // Replace multiple spaces/tabs with single space, but preserve newlines
      .replace(/[ \t]+\n/g, '\n') // Remove trailing spaces before newlines
      .replace(/\n[ \t]+/g, '\n') // Remove leading spaces after newlines
      .trim();
  }

  private static applyRephrasing(text: string) {
    let processedText = text;

    // Iterate through each phrase and apply replacements
    const entries = Array.from(this.phrasesToReplace.entries());

    for (let i = 0; i < entries.length; i++) {
      const [phrase, alternatives] = entries[i];
      const regex = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([.,])`, 'gi');

      processedText = processedText.replace(regex, (match, punctuation) => {
        const randomIndex = Math.floor(Math.random() * alternatives.length);
        return alternatives[randomIndex] + punctuation;
      });
    }

    return processedText;
  }

  static manualHumanisation(
    text: string,
    options: (
      | 'removeEmojis'
      | 'applyRephrasing'
      | 'lowercaseAbbreviations'
      | 'removeNeedlessPunctuation'
    )[]
  ) {
    let processedText = text;

    if (options.includes('removeEmojis')) {
      processedText = this.removeEmojis(processedText);
    }

    if (options.includes('lowercaseAbbreviations')) {
      processedText = this.lowercaseCommonAbbreviations(processedText);
    }

    if (options.includes('removeNeedlessPunctuation')) {
      processedText = this.removeNeedlessPunctuation(processedText);
    }

    if (options.includes('applyRephrasing')) {
      processedText = this.applyRephrasing(processedText);
    }

    return processedText;
  }

  /**
   * Calls AI-Text-Humanizer.com (the optional `humaniser` feature).
   * Without its credentials the text comes back unchanged, so callers never fail.
   */
  private static async requestHumanisedText(text: string): Promise<string> {
    if (!isFeatureEnabled('humaniser')) {
      logFeatureDisabledOnce('humaniser');
      return text;
    }

    const url = 'https://ai-text-humanizer.com/api.php';
    const params = new URLSearchParams({
      email: validateEnv('AI_TEXT_HUMANIZER_EMAIL'),
      pw: validateEnv('AI_TEXT_HUMANIZER_PASSWORD'),
      text,
    });

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Humanizer API error: ${response.status} - ${errorText}`);
    }

    return response.text();
  }

  static async humanizeContent({
    text,
    projectId,
    workspaceId,
  }: {
    text: string;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
  }) {
    const humanisedText = await this.requestHumanisedText(text);

    // Create a record of the humanized content
    const id = createHumaniserId();
    const dto: HumaniserDTO = {
      id,
      projectId,
      workspaceId,
      humanisedText,
      originalText: text,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    };

    await this.collection.doc(id).set(dto);

    return mapHumaniserDTO(dto);
  }

  static async getHumanisedContentById(humaniserId: HumaniserId) {
    const dataFn = async () => {
      const doc = await this.collection.doc(humaniserId).get();

      if (!doc.exists) {
        return {
          type: 'not_found',
        } as const;
      }

      const dto = doc.data() as HumaniserDTO;

      return {
        type: 'success',
        data: mapHumaniserDTO(dto),
      } as const;
    };

    return wrapRedis(redisKeys.humaniser.byId(humaniserId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
      skipCacheIfEmpty: 'data',
    });
  }
}
