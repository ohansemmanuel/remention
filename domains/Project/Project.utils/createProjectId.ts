import { getCustomNanoId } from '@app/utils/getCustomNanoId';

import { ProjectId } from '../Project.types/ProjectId';

export const createProjectId = () => `prj_${getCustomNanoId(25)}` as ProjectId;
