import { UserUsage, UserUsageDTO } from '../User.types/UserUsage';

export const mapUserUsageDTOToUserUsage = (dto: UserUsageDTO): UserUsage => {
  return {
    ...dto,
    lastUpdated: dto.lastUpdated.toMillis(),
  };
};
