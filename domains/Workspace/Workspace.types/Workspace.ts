import { WorkspaceDTO } from './WorkspaceDTO';

export type Workspace = Omit<WorkspaceDTO, 'createdAt' | 'updatedAt'> & {
  createdAt: number;
  updatedAt: number;
};
