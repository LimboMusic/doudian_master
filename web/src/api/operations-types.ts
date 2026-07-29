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

export type OperationIntent = "daily_observe" | "repair_probe" | "new_formal_snapshot";

export type ExecutionStatus = "running" | "completed" | "failed" | "cancelled";
export type QualityStatus = "complete" | "partial" | "degraded";
export type RecommendationStatus = "eligible" | "warming_up" | "blocked";

export type TriAxisStatus = {
  executionStatus: ExecutionStatus;
  qualityStatus: QualityStatus;
  recommendationStatus: RecommendationStatus;
};

export type GateOutcome = "pass" | "fail" | "warn" | "skip";

export type GateEvaluation = {
  gateId: string;
  level: "run" | "candidate";
  labelZh: string;
  status: GateOutcome;
  actualValue: string | number | boolean | null;
  reasonCode: string;
  evidenceRefs: string[];
  evidenceCapturedAt?: string;
  source?: string;
  nextActionZh?: string;
  candidateId?: string;
};

export type NextRunPlanItem = {
  priority: number;
  goalZh: string;
  missingGateIds: string[];
  suggestedIntent: OperationIntent;
  expectedEvidenceZh: string;
  whyNotAutoZh: string;
};

export type NextRunPlan = {
  generatedAt: string;
  items: NextRunPlanItem[];
};

export type ResourceAvailability = "available" | "degraded" | "unavailable";

export type ResourceMatrix = {
  checkedAt: string;
  entries: Array<{
    id: string;
    status: ResourceAvailability;
    reasonCode?: string;
    detailZh?: string;
    checkedAt: string;
  }>;
  sourceDegrades: Record<string, ResourceAvailability>;
  blockDeepDive: boolean;
  blockNewSteps: boolean;
};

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
  operationIntent?: OperationIntent;
  triAxis?: TriAxisStatus;
  nextRunPlan?: NextRunPlan;
  resourceMatrix?: ResourceMatrix;
  formalSnapshotAuditReason?: string;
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
  triAxis?: TriAxisStatus;
  nextRunPlan?: NextRunPlan;
  operationIntent?: OperationIntent;
};
