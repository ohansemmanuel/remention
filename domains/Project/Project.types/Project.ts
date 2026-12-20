import { ProjectDTO } from './ProjectDTO';

export type Project = Omit<ProjectDTO, 'createdAt' | 'updatedAt'> & {
  createdAt: number;
  updatedAt: number;
};
