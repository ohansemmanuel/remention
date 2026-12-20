import { WorkspaceMember } from '../Workspace.types/WorkspaceMember';
import { WorkspaceMemberDTO } from '../Workspace.types/WorkspaceMemberDTO';

export const mapWorkspaceMemberDTOToMember = (member: WorkspaceMemberDTO): WorkspaceMember => {
  return {
    ...member,
    joinedAt: member.joinedAt.toMillis(),
  };
};
