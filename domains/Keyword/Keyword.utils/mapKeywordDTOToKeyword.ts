import { Keyword } from '../Keyword.types/Keyword';
import { KeywordDTO } from '../Keyword.types/KeywordDTO';

export const mapKeywordDTOToKeyword = (dto: KeywordDTO): Keyword => {
  return {
    ...dto,
    createdAt: dto.createdAt.toMillis(),
    updatedAt: dto.updatedAt.toMillis(),
  };
};
