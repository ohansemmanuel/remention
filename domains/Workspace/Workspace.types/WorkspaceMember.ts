import { WorkspaceMemberDTO } from './WorkspaceMemberDTO';

export type WorkspaceMember = Omit<WorkspaceMemberDTO, 'joinedAt'> & {
  joinedAt: number;
};
