/** Operations API types for competitor-monitor Web console */

export type RunStatus =
  | "created"
  | "preflight"
  | "collecting"
  | "deciding"
  | "agent_pending"
  | "rendering"
  | "completed"
  | "partial"
  | "failed"
  | "cancelled";

export type WorkflowIndexEntry = {
  runId: string;
  workflowId: string;
  shopId: string;
  reportDate: string;
  status: RunStatus;
  createdAt: string;
  updatedAt: string;
  reportPath?: string;
  formalReportSelected: boolean;
  force: boolean;
};

export type OperationRun = {
  runId: string;
  workflowId: string;
  shopId: string;
  reportDate: string;
  status: RunStatus;
  mode: string;
  trigger: string;
  force: boolean;
  createdAt: string;
  updatedAt: string;
  warnings?: string[];
  error?: { code?: string; message?: string };
};

/** FE view of a step — normalized from API `id`/`description`/`finishedAt`. */
export type OperationStep = {
  stepId: string;
  runId: string;
  name: string;
  status: string;
  startedAt?: string;
  endedAt?: string;
  attempt?: number;
  error?: { code?: string; message?: string };
  outputSummary?: Record<string, unknown>;
  warnings?: string[];
};

/** Raw API step shape (backend OperationStep). */
export type ApiOperationStep = {
  id: string;
  description?: string;
  status: string;
  startedAt?: string;
  finishedAt?: string;
  attempt?: number;
  error?: { code?: string; message?: string };
  outputSummary?: Record<string, unknown>;
  warnings?: string[];
};

export type ReportPointers = {
  formalByDate: Record<string, string>;
  latestRunId?: string;
  latestCompleteRunId?: string;
  latestDailyPath?: string;
  latestCompletePath?: string;
};

export type AuditEvent = {
  eventId: string;
  type: string;
  occurredAt: string;
  runId?: string;
  stepId?: string;
  candidateId?: string;
  alertId?: string;
  payload: Record<string, unknown>;
};

export type FeedbackAction = "follow" | "keep_watching" | "exclude" | "insufficient_evidence";

export type HumanReviewEvent = {
  eventId: string;
  candidateId: string;
  action: FeedbackAction | "ack_alert";
  occurredAt: string;
  actorSessionId?: string;
  actorDisplayName?: string;
  note?: string;
};

export type AlertRecord = {
  alertId: string;
  type: string;
  occurredAt: string;
  candidateId?: string;
  archived?: boolean;
  acknowledgements?: Array<{
    browserSessionId: string;
    displayName?: string;
    acknowledgedAt: string;
    note?: string;
  }>;
};

export type OperationRunResult = {
  runId: string;
  status: RunStatus;
  reportDate?: string;
  warnings?: string[];
  reused?: boolean;
};
