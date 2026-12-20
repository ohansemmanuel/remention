import { EnrichedMention, EnrichedMentionDTO } from '../Mention.types/Mention';

export const mapMentionDtoToEnrichedMention = (dto: EnrichedMentionDTO): EnrichedMention => {
  return {
    ...dto,
    /**
     * Labels are populated when fetching mentions via labelIds
     */
    labels: [],
    ttl: dto.ttl.toMillis(),
    createdAt: dto.createdAt.toMillis(),
    updatedAt: dto.updatedAt.toMillis(),
  };
};
