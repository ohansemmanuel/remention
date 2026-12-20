import { getCustomNanoId } from '@app/utils/getCustomNanoId';

import { CustomToneId } from '../CustomTone.types/CustomToneId';

export const createCustomToneId = () => `ct_${getCustomNanoId(25)}` as CustomToneId;
