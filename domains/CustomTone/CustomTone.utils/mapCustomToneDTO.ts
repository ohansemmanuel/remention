import { CustomToneDTO } from '../CustomTone.types/CustomToneDTO';
import { CustomTone } from '../CustomTone.types/CustomTone';

export const mapCustomToneDTO = (dto: CustomToneDTO): CustomTone => {
  return {
    ...dto,
    createdAt: dto.createdAt.toDate().getTime(),
    updatedAt: dto.updatedAt.toDate().getTime(),
  };
};
