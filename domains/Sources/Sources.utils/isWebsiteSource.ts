import { Source } from '../Sources.types/Source';
import { SourceType, WebsiteSourceData } from '../Sources.types/SourceDTO';

type WebsiteSource = Omit<Source, 'data' | 'type'> & {
  type: Extract<SourceType, 'website'>;
  data: WebsiteSourceData;
};

export function isWebsiteSource(source: Source): source is WebsiteSource {
  return source.type === 'website';
}
