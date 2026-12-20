import { WorkspaceMemberProjectAccessDTO } from './WorkspaceMemberProjectAccessDTO';

export type WorkspaceMemberProjectAccess = Omit<WorkspaceMemberProjectAccessDTO, 'modifiedAt'> & {
  modifiedAt: number;
};
