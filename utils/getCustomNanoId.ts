import { customAlphabet } from 'nanoid';
import { NANOID_ALPHABET } from '@app/constants/nanoid';

export const getCustomNanoId = (length: number) => {
  const nanoid = customAlphabet(NANOID_ALPHABET, length);
  return nanoid();
};
