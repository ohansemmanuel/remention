import { UserActivation, UserActivationDTO } from '../User.types/UserActivation';

export const mapUserActivationDTOToUserActivation = (dto: UserActivationDTO): UserActivation => ({
  userId: dto.userId,
  createdAt: dto.createdAt.toDate(),
  updatedAt: dto.updatedAt.toDate(),
  hasFirstLogin: dto.hasFirstLogin,
  hasFirstReplyPost: dto.hasFirstReplyPost,
  firstLoginAt: dto.firstLoginAt?.toDate(),
  firstReplyPostAt: dto.firstReplyPostAt?.toDate(),
  hasFirstProjectCreation: dto.hasFirstProjectCreation,
  firstProjectCreationAt: dto.firstProjectCreationAt?.toDate(),
  hasFirstMentionReplyGeneration: dto.hasFirstMentionReplyGeneration,
  firstMentionReplyGenerationAt: dto.firstMentionReplyGenerationAt?.toDate(),
});
