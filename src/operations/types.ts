/**
 * Operations workflow contracts (Gate A).
 * Time zone for reportDate / run windows: Asia/Shanghai calendar days.
 */

export const OPERATION_WORKFLOW_SCHEMA_VERSION = 1 as const;

export type WorkflowTrigger = "manual" | "schedule" | "skill" | "web" | "resume" | "repair";

export type OperationMode = "observe";

/** Explicit same-day operation intent (replaces ambiguous `force` for new runs). */
export type OperationIntent =
  | "daily_observe"
  | "repair_probe"
  | "new_formal_snapshot";

export type ExecutionStatus = "running" | "completed" | "failed" | "cancelled";
export type QualityStatus = "complete" | "partial" | "degraded";
export type RecommendationStatus = "eligible" | "warming_up" | "blocked";

export type TriAxisStatus = {
  schemaVersion: 1;
  executionStatus: ExecutionStatus;
  qualityStatus: QualityStatus;
  recommendationStatus: RecommendationStatus;
};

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

export type StepStatus =
  | "pending"
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "skipped"
  | "cancelled"
  | "cancelled_forced"
  | "timed_out";

export type CapabilityKind = "read" | "write";

export type CapabilityId =
  | "compass.read"
  | "douyin-app.read"
  | "xiaofeng-source.read"
  | "agent.annotate"
  | "report.render"
  | "store.write"
  | "edit-draft-goods"
  | "set-direct-discount"
  | "set-coupon-goods"
  | "publish-goods"
  | "adjust-price"
  | "execute-rollback"
  | (string & {});

export type ErrorClass =
  | "transient"
  | "credential_expired"
  | "policy_denied"
  | "validation"
  | "timeout"
  | "cancelled"
  | "data_unavailable"
  | "permanent"
  | "unknown";

export type DataSourceStatus = "available" | "degraded" | "unavailable";

export type OperationError = {
  class: ErrorClass;
  code: string;
  message: string;
  retryable: boolean;
  details?: Record<string, unknown>;
};

export type CapabilityDeclaration = {
  id: CapabilityId;
  kind: CapabilityKind;
  description: string;
};

export type StepArtifactRef = {
  kind: string;
  path: string;
  evidenceId?: string;
};

export type OperationStepDef = {
  id: string;
  dependsOn: string[];
  idempotencyKey: string;
  capabilities: CapabilityId[];
  timeoutMs: number;
  maxAttempts: number;
  /** If true, step may finish after 17:00 Asia/Shanghai once started. */
  safeAfterCutoff: boolean;
  description?: string;
};

export type OperationStep = OperationStepDef & {
  status: StepStatus;
  attempt: number;
  startedAt?: string;
  finishedAt?: string;
  inputSummary?: Record<string, unknown>;
  outputSummary?: Record<string, unknown>;
  artifacts: StepArtifactRef[];
  error?: OperationError;
  parentRunId?: string;
  operation?: string;
  cancelRequestedAt?: string;
};

export type OperationRun = {
  schemaVersion: typeof OPERATION_WORKFLOW_SCHEMA_VERSION;
  runId: string;
  workflowId: string;
  shopId: string;
  reportDate: string;
  trigger: WorkflowTrigger;
  mode: OperationMode;
  status: RunStatus;
  /** @deprecated Prefer operationIntent; kept for compatibility projection. */
  force: boolean;
  /** Same-day intent: daily_observe | repair_probe | new_formal_snapshot */
  operationIntent?: OperationIntent;
  /** Independent axes; `status` remains a compatibility projection. */
  triAxis?: TriAxisStatus;
  createdAt: string;
  updatedAt: string;
  policyVersion: string;
  configVersion: string;
  warnings: string[];
  dataSources: Record<string, DataSourceStatus>;
  reportPath?: string;
  formalReportSelected: boolean;
  parentRunId?: string;
  /** Structured recovery plan for partial/degraded runs (max 3 items). */
  nextRunPlan?: {
    schemaVersion: 1;
    generatedAt: string;
    items: Array<{
      priority: number;
      goalZh: string;
      missingGateIds: string[];
      suggestedIntent: OperationIntent;
      expectedEvidenceZh: string;
      whyNotAutoZh: string;
    }>;
  };
  resourceMatrix?: {
    schemaVersion: 1;
    checkedAt: string;
    entries: Array<{
      id: string;
      status: DataSourceStatus;
      reasonCode?: string;
      detailZh?: string;
      checkedAt: string;
    }>;
    sourceDegrades: Record<string, DataSourceStatus>;
    blockDeepDive: boolean;
    blockNewSteps: boolean;
  };
  maintenance?: {
    status: "ok" | "maintenance_partial";
    pendingCleanupCount?: number;
    errorSummary?: string;
  };
  /** Offline Gate A / tests */
  fixtureId?: string;
  /** Audit reason required when operationIntent=new_formal_snapshot */
  formalSnapshotAuditReason?: string;
};

export type OperationRunResult = {
  runId: string;
  status: RunStatus;
  triAxis?: TriAxisStatus;
  reportPath?: string;
  warnings: string[];
  steps: Array<{ id: string; status: StepStatus; error?: OperationError }>;
  reusedExisting: boolean;
  nextRunPlan?: OperationRun["nextRunPlan"];
  operationIntent?: OperationIntent;
};

export type RunOperationWorkflowInput = {
  workflowId: string;
  trigger: WorkflowTrigger;
  mode: OperationMode;
  shopId?: string;
  runId?: string;
  date?: string;
  /** @deprecated Prefer operationIntent */
  force?: boolean;
  operationIntent?: OperationIntent;
  /** Required when operationIntent=new_formal_snapshot */
  formalSnapshotAuditReason?: string;
  /** Offline / test: use fixture pack instead of live adapters */
  fixtureId?: string;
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

export type ReportPointers = {
  /** reportDate -> selected formal runId */
  formalByDate: Record<string, string>;
  /** latest run of any status */
  latestRunId?: string;
  /** latest completed (non-partial) formal report */
  latestCompleteRunId?: string;
  latestDailyPath?: string;
  latestCompletePath?: string;
};

export type StepHandler = (ctx: {
  run: OperationRun;
  step: OperationStep;
  store: import("./runtime/store.js").WorkflowStore;
  signal: AbortSignal;
}) => Promise<{
  outputSummary?: Record<string, unknown>;
  artifacts?: StepArtifactRef[];
  warnings?: string[];
  dataSources?: Record<string, DataSourceStatus>;
}>;

export type WorkflowDefinition = {
  workflowId: string;
  buildSteps: (run: OperationRun, opts: { fixtureId?: string }) => OperationStepDef[];
  handlers: Record<string, StepHandler>;
};
