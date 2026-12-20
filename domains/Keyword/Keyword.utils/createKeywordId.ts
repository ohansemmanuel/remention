import { getCustomNanoId } from '@app/utils/getCustomNanoId';

import { KeywordId } from '../Keyword.types/KeywordId';

export const createKeywordId = () => `kwd_${getCustomNanoId(25)}` as KeywordId;
