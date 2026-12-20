import { Timestamp } from 'firebase-admin/firestore';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { SourceId } from './SourceId';

export type SourceDocumentDTO = {
  id: string;
  type: 'text' | 'website';
  sourceId: SourceId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  url: string;
  title: string;
  summary: string;
  content: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type SourceDocument = Omit<SourceDocumentDTO, 'createdAt' | 'updatedAt'> & {
  createdAt: number;
  updatedAt: number;
};
