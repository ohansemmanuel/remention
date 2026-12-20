import { Timestamp } from 'firebase-admin/firestore';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { SourceId } from './SourceId';

export type SourceStatus = 'ready' | 'processing' | 'error';
export type SourceType = 'website' | 'file' | 'text' | 'qa' | 'notion';

export type WebsiteSourceData = {
  links: { url: string }[];
  title: string;
  description?: string;
};

export type TextSourceBlock = {
  id: string;
};

export type TextSourceData = {
  blocks: TextSourceBlock[];
  title: string;
  description?: string;
};

// Base fields shared by all source types
type SourceDTOBase = {
  id: SourceId;
  status: SourceStatus;
  createdBy: UserId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

// Discriminated union for SourceDTO based on type
export type SourceDTO =
  | (SourceDTOBase & { type: 'website'; data: WebsiteSourceData })
  | (SourceDTOBase & { type: 'text'; data: TextSourceData })
  | (SourceDTOBase & { type: 'file'; data: SourceData })
  | (SourceDTOBase & { type: 'qa'; data: SourceData })
  | (SourceDTOBase & { type: 'notion'; data: SourceData });

// Union of all possible source data types
export type SourceData = TextSourceData | WebsiteSourceData;
