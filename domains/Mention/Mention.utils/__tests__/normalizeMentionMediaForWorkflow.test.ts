import { isRelevanceMatch } from '../isRelevanceMatch';
import { normalizeMentionMediaForWorkflow } from '../normalizeMentionMediaForWorkflow';

describe('normalizeMentionMediaForWorkflow', () => {
  it('keeps undefined and null as they are', () => {
    expect(normalizeMentionMediaForWorkflow(undefined)).toBeUndefined();
    expect(normalizeMentionMediaForWorkflow(null)).toBeNull();
  });

  it('converts BrightData-style media to trigger media', () => {
    expect(
      normalizeMentionMediaForWorkflow({ images: ['https://a.png', ' '], videos: 'https://b.mp4' })
    ).toEqual([
      { type: 'image', url: 'https://a.png' },
      { type: 'video', url: 'https://b.mp4' },
    ]);
  });

  it('returns null for "null" strings', () => {
    expect(normalizeMentionMediaForWorkflow({ images: 'null', videos: 'null' })).toBeNull();
  });

  it('keeps canonical media and drops invalid items', () => {
    expect(
      normalizeMentionMediaForWorkflow([
        { type: 'image', url: 'https://a.png' },
        { type: 'audio', url: 'https://c.mp3' },
      ])
    ).toEqual([{ type: 'image', url: 'https://a.png' }]);
  });
});

describe('isRelevanceMatch', () => {
  it('matches a single rating or a list', () => {
    expect(isRelevanceMatch('high', 'high')).toBe(true);
    expect(isRelevanceMatch('low', 'high')).toBe(false);
    expect(isRelevanceMatch('medium', ['high', 'medium'])).toBe(true);
    expect(isRelevanceMatch('low', ['high', 'medium'])).toBe(false);
  });

  it('matches nothing without a selection', () => {
    expect(isRelevanceMatch('high', undefined)).toBe(false);
    expect(isRelevanceMatch('high', [])).toBe(false);
  });
});
