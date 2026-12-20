import { Humaniser } from '../Humaniser.types/Humaniser';
import { HumaniserDTO } from '../Humaniser.types/HumaniserDTO';

export const mapHumaniserDTO = (dto: HumaniserDTO): Humaniser => {
  return {
    ...dto,
    createdAt: dto.createdAt.toMillis(),
    updatedAt: dto.updatedAt.toMillis(),
  };
};
