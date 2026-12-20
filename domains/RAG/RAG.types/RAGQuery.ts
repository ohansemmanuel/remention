import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { SourceId } from '@app/domains/Sources/Sources.types/SourceId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

export type RAGMetadataFilter = {
  sourceId?: SourceId | SourceId[];
  projectId?: ProjectId | ProjectId[];
  url?: string | string[];
  title?: string;
};

export type RAGQueryParams = {
  query: string;
  workspaceId: WorkspaceId;
  topK?: number;
  threshold?: number;
  metadataFilter?: RAGMetadataFilter;
  includeMetadata?: boolean;

  enableQueryRewriting?: boolean;
  enableGuardrails?: boolean;
  maxQueryVariations?: number;
};

export type QueryRewriteResult = {
  originalQuery: string;
  rewrittenQueries: string[];
  processingTimeMs: number;
};

export type GuardrailResult =
  | {
      readonly status: 'passed';
      readonly type: 'input' | 'output';
    }
  | {
      readonly type: 'input';
      readonly status: 'blocked';
      readonly violations: readonly string[];
    }
  | {
      readonly type: 'output';
      readonly status: 'blocked';
      readonly violations: readonly string[];
      readonly filteredContent?: string;
    }
  | {
      readonly status: 'error';
      readonly type: 'input' | 'output';
      readonly violations: readonly string[];
    };

export type RAGResult = {
  id: string;
  content: string;
  score: number;
  metadata: {
    url: string;
    sourceId: SourceId;
    title: string;
    projectId: ProjectId;
    summary: string;
  };
};

export type RAGResponse =
  | { status: 'guardrail_blocked'; result: GuardrailResult }
  | {
      status: 'success';

      results: RAGResult[];
      query: string;
      processingTimeMs: number;

      // Enhanced response data
      queryRewrite?: QueryRewriteResult;
      inputGuardrails?: GuardrailResult;
      outputGuardrails?: GuardrailResult;
    };
