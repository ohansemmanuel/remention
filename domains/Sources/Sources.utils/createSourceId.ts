import { getCustomNanoId } from '@app/utils/getCustomNanoId';

import { SourceId } from '../Sources.types/SourceId';
import { SourceType } from '../Sources.types/SourceDTO';

export const createSourceId = (type: SourceType) =>
  `src_${type}_${getCustomNanoId(25)}` as SourceId;
