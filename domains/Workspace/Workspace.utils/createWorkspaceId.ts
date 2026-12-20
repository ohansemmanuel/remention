import { WorkspaceId } from '../Workspace.types/WorkspaceId';
import { getCustomNanoId } from '@app/utils/getCustomNanoId';

export const createWorkspaceId = () => `ws_${getCustomNanoId(25)}` as WorkspaceId;
