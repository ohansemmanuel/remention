import { Source } from '../Sources.types/Source';
import { SourceType, TextSourceData } from '../Sources.types/SourceDTO';

type TextSource = Omit<Source, 'data' | 'type'> & {
  type: Extract<SourceType, 'text'>;
  data: TextSourceData;
};

export const isTextSource = (source: Source): source is TextSource => source.type === 'text';
