export type TimelineEntryAction =
  | 'workflow_started'
  | 'workflow_stopped'
  | 'workflow_paused'
  | 'workflow_resumed'
  | 'workflow_completed'
  | 'workflow_failed'
  | 'node_processing_start'
  | 'node_processing_complete'
  | 'node_processing_failed'
  | 'node_processing_paused'
  | 'node_processing_resumed';

type BaseTimelineEntry = {
  timestamp: number;
};

type WorkflowLevelEntry = BaseTimelineEntry & {
  action:
    | 'workflow_started'
    | 'workflow_stopped'
    | 'workflow_paused'
    | 'workflow_resumed'
    | 'workflow_completed'
    | 'workflow_failed';
  msg: string;
};

type NodeLevelEntry = BaseTimelineEntry & {
  nodeId: string;
  action:
    | 'node_processing_start'
    | 'node_processing_complete'
    | 'node_processing_paused'
    | 'node_processing_resumed';
  msg?: string;
};

type NodeFailedEntry = BaseTimelineEntry & {
  msg: string;
  nodeId: string;
  action: 'node_processing_failed';
};

export type TimelineEntry = WorkflowLevelEntry | NodeLevelEntry | NodeFailedEntry;

export type Timeline = TimelineEntry[];
