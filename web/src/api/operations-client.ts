import type {
  AlertRecord,
  ApiOperationStep,
  AuditEvent,
  FeedbackAction,
  HumanReviewEvent,
  OperationIntent,
  OperationRun,
  OperationRunResult,
  OperationStep,
  ReportPointers,
  WorkflowIndexEntry,
} from "./operations-types";

function normalizeStep(raw: ApiOperationStep, runId: string): OperationStep {
  return {
    stepId: raw.id,
    runId,
    name: raw.description ?? raw.id,
    status: raw.status,
    startedAt: raw.startedAt,
    endedAt: raw.finishedAt,
    attempt: raw.attempt,
    error: raw.error,
    outputSummary: raw.outputSummary,
    warnings: raw.warnings,
  };
}

const BROWSER_SESSION_KEY = "doudian_ops_browser_session_id";

export function getBrowserSessionId(): string {
  try {
    let id = localStorage.getItem(BROWSER_SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(BROWSER_SESSION_KEY, id);
    }
    return id;
  } catch {
    return `anon-${Date.now()}`;
  }
}

async function jsonOrError<T>(r: Response): Promise<T> {
  const j = (await r.json()) as T & { error?: string };
  if (!r.ok) {
    throw new Error((j as { error?: string }).error ?? `HTTP ${r.status}`);
  }
  return j;
}

export async function fetchOperationRuns(q?: {
  today?: boolean;
  reportDate?: string;
  status?: string;
  workflowId?: string;
}): Promise<{ runs: WorkflowIndexEntry[]; reportDate: string | null }> {
  const params = new URLSearchParams();
  if (q?.today) params.set("today", "1");
  if (q?.reportDate) params.set("reportDate", q.reportDate);
  if (q?.status) params.set("status", q.status);
  if (q?.workflowId) params.set("workflowId", q.workflowId);
  const r = await fetch(`/api/operations/runs?${params}`);
  return jsonOrError(r);
}

export async function fetchPointers(): Promise<ReportPointers> {
  const r = await fetch("/api/operations/pointers");
  return jsonOrError(r);
}

export async function fetchRunDetail(
  runId: string,
): Promise<{ run: OperationRun; steps: OperationStep[] }> {
  const r = await fetch(`/api/operations/runs/${encodeURIComponent(runId)}`);
  const data = await jsonOrError<{ run: OperationRun; steps: ApiOperationStep[] }>(r);
  return {
    run: data.run,
    steps: (data.steps ?? []).map((s) => normalizeStep(s, data.run.runId)),
  };
}

export async function fetchRunReport(runId: string): Promise<{
  runId: string;
  reportDate: string;
  status: string;
  manifest: {
    htmlRelativePath?: string;
    top5CandidateIds?: string[];
    warnings?: string[];
    integrity?: { ok: boolean; issues: string[] };
    reportKind?: "observation" | "formal_recommendation";
    triAxis?: import("./operations-types").TriAxisStatus;
    runGates?: import("./operations-types").GateEvaluation[];
    candidateGates?: import("./operations-types").GateEvaluation[];
    nextRunPlan?: import("./operations-types").NextRunPlan;
    resourceMatrix?: import("./operations-types").ResourceMatrix;
    discoveryAuditSummary?: {
      rawCount: number;
      shortlistCount: number;
      deepCount: number;
      sourceExhausted: string[];
    };
  } | null;
  htmlExists: boolean;
  htmlUrl: string | null;
}> {
  const r = await fetch(`/api/operations/runs/${encodeURIComponent(runId)}/report`);
  return jsonOrError(r);
}

export async function startOrResumeRun(body: {
  runId?: string;
  force?: boolean;
  fixtureId?: string;
  date?: string;
  shopId?: string;
  operationIntent?: OperationIntent;
  formalSnapshotAuditReason?: string;
}): Promise<OperationRunResult> {
  const r = await fetch("/api/operations/runs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      workflowId: "competitor-monitor-daily",
      trigger: "web",
      ...body,
    }),
  });
  return jsonOrError(r);
}

export async function fetchAudit(q?: {
  runId?: string;
  type?: string;
  candidateId?: string;
  limit?: number;
}): Promise<{ events: AuditEvent[]; total: number }> {
  const params = new URLSearchParams();
  if (q?.runId) params.set("runId", q.runId);
  if (q?.type) params.set("type", q.type);
  if (q?.candidateId) params.set("candidateId", q.candidateId);
  if (q?.limit) params.set("limit", String(q.limit));
  const r = await fetch(`/api/operations/audit?${params}`);
  return jsonOrError(r);
}

export async function submitFeedback(input: {
  candidateId: string;
  action: FeedbackAction;
  note?: string;
  displayName?: string;
  runId?: string;
}): Promise<{ event: HumanReviewEvent }> {
  const r = await fetch(
    `/api/operations/candidates/${encodeURIComponent(input.candidateId)}/feedback`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-browser-session-id": getBrowserSessionId(),
      },
      body: JSON.stringify({
        action: input.action,
        note: input.note,
        displayName: input.displayName,
        runId: input.runId,
        browserSessionId: getBrowserSessionId(),
      }),
    },
  );
  return jsonOrError(r);
}

export async function fetchCandidateFeedback(
  candidateId: string,
): Promise<{ events: HumanReviewEvent[] }> {
  const r = await fetch(
    `/api/operations/candidates/${encodeURIComponent(candidateId)}/feedback`,
  );
  return jsonOrError(r);
}

export async function fetchAlerts(q?: {
  archived?: boolean;
  type?: string;
}): Promise<{ alerts: AlertRecord[]; nextCursor?: string }> {
  const params = new URLSearchParams();
  if (q?.archived === false) params.set("archived", "0");
  else params.set("archived", "1");
  if (q?.type) params.set("type", q.type);
  const r = await fetch(`/api/operations/alerts?${params}`);
  return jsonOrError(r);
}

export async function ackAlert(input: {
  alertId: string;
  note?: string;
  displayName?: string;
}): Promise<unknown> {
  const r = await fetch(`/api/operations/alerts/${encodeURIComponent(input.alertId)}/ack`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      browserSessionId: getBrowserSessionId(),
      note: input.note,
      displayName: input.displayName,
    }),
  });
  return jsonOrError(r);
}
