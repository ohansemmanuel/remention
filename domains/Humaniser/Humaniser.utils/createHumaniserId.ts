import { nanoid } from 'nanoid';
import { HumaniserId } from '../Humaniser.types/HumaniserId';

export const createHumaniserId = () => `humaniser_${nanoid()}` as HumaniserId;
