import { Project } from '../Project.types/Project';
import { ProjectDTO } from '../Project.types/ProjectDTO';

export const mapProjectDTOToProject = (dto: ProjectDTO): Project => {
  return {
    ...dto,
    createdAt: dto.createdAt.toMillis(),
    updatedAt: dto.updatedAt.toMillis(),
    /** Backward compatibility. Older projects may not have replyInstruction. */
    replyInstruction: dto.replyInstruction || null,
  };
};
