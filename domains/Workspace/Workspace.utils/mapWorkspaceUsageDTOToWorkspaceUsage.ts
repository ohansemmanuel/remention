import { WorkspaceUsage, WorkspaceUsageDTO } from '../Workspace.types/WorkspaceUsage';

export const mapWorkspaceUsageDTOToWorkspaceUsage = (dto: WorkspaceUsageDTO): WorkspaceUsage => ({
  ...dto,
  currentAutomations: dto.currentAutomations ? { ...dto.currentAutomations } : {},
  lastUpdated: dto.lastUpdated.toMillis(),
});
