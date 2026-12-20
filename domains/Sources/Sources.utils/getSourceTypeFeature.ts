import { OptionalFeature } from '@app/constants/features';

/**
 * The optional feature a source type needs. Website sources also need Tavily to crawl.
 */
export const getSourceTypeFeature = (
  type: 'text' | 'website'
): Extract<OptionalFeature, 'knowledgeSources' | 'websiteSources'> =>
  type === 'website' ? 'websiteSources' : 'knowledgeSources';
