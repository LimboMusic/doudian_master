import { randomUUID } from "node:crypto";
import type {
  OperationIntent,
  OperationRun,
  OperationRunResult,
  OperationStep,
  OperationStepDef,
  RunOperationWorkflowInput,
  RunStatus,
  StepStatus,
  WorkflowDefinition,
} from "../types.js";
import { OPERATION_WORKFLOW_SCHEMA_VERSION } from "../types.js";
import { makeError, OperationWorkflowError } from "./errors.js";
import { checkObservePolicy, ensureDefaultCapabilities, policyDenialError } from "./policy.js";
import type { WorkflowStore } from "./store.js";
import { isAfterStepCutoff, shanghaiReportDate } from "./time.js";

/** Resolve explicit intent; `force` alone maps to daily_observe with a new run. */
export function resolveOperationIntent(input: RunOperationWorkflowInput): OperationIntent {
  if (input.operationIntent) return input.operationIntent;
  if (input.trigger === "repair") return "repair_probe";
  if (input.force) return "daily_observe";
  return "daily_observe";
}

/** Whether this intent may write formal ProductSnapshot role=formal / formal pointers. */
export function intentMayWriteFormalSnapshot(intent: OperationIntent): boolean {
  return intent === "daily_observe" || intent === "new_formal_snapshot";
}

const TERMINAL_STEP: StepStatus[] = [
  "succeeded",
  "failed",
  "skipped",
  "cancelled",
  "cancelled_forced",
  "timed_out",
];

const SUCCESS_STEP: StepStatus[] = ["succeeded", "skipped"];

export type RunnerOptions = {
  store: WorkflowStore;
  workflows: Map<string, WorkflowDefinition>;
  lockOwner?: string;
  /** Injected clock for tests */
  now?: () => Date;
  /** Skip 17:00 cutoff (tests / fixture mode) */
  ignoreCutoff?: boolean;
};

function nowIso(now: () => Date): string {
  return now().toISOString();
}

function defToStep(def: OperationStepDef): OperationStep {
  return {
    ...def,
    status: "pending",
    attempt: 0,
    artifacts: [],
  };
}

export function convergeRunStatus(steps: OperationStep[]): RunStatus {
  if (!steps.length) return "failed";
  const statuses = steps.map((s) => s.status);
  if (statuses.every((s) => SUCCESS_STEP.includes(s))) return "completed";
  if (statuses.some((s) => s === "cancelled" || s === "cancelled_forced")) {
    if (statuses.some((s) => SUCCESS_STEP.includes(s))) return "partial";
    return "cancelled";
  }
  if (statuses.some((s) => !TERMINAL_STEP.includes(s))) {
    // still running — caller sets intermediate
    return "collecting";
  }
  if (statuses.some((s) => SUCCESS_STEP.includes(s)) && statuses.some((s) => s === "failed" || s === "timed_out")) {
    return "partial";
  }
  if (statuses.every((s) => s === "failed" || s === "timed_out" || s === "skipped")) {
    return statuses.some((s) => s === "failed" || s === "timed_out") ? "failed" : "completed";
  }
  return "partial";
}

/** Predict final run status assuming `stepId` will succeed (e.g. while rendering the report). */
export function predictRunStatusAssumingStepSuccess(
  steps: OperationStep[],
  stepId: string,
): RunStatus {
  const projected = steps.map((s) =>
    s.id === stepId && !TERMINAL_STEP.includes(s.status)
      ? { ...s, status: "succeeded" as const }
      : s,
  );
  return convergeRunStatus(projected);
}

export async function runOperationWorkflow(
  input: RunOperationWorkflowInput,
  opts: RunnerOptions,
): Promise<OperationRunResult> {
  ensureDefaultCapabilities();
  const now = opts.now ?? (() => new Date());
  const store = opts.store;
  await store.ensureLayout();

  const workflow = opts.workflows.get(input.workflowId);
  if (!workflow) {
    throw new OperationWorkflowError(
      makeError("validation", "unknown_workflow", `Unknown workflow: ${input.workflowId}`),
    );
  }

  if (input.mode !== "observe") {
    throw new OperationWorkflowError(
      makeError("policy_denied", "mode_unsupported", "Only observe mode is supported in phase 1"),
    );
  }

  const shopId = input.shopId ?? process.env.COMPETITOR_MONITOR_SHOP_ID ?? "default-shop";
  const reportDate = input.date ?? shanghaiReportDate(now());
  const lockOwner = opts.lockOwner ?? `runner-${process.pid}-${randomUUID().slice(0, 8)}`;

  const operationIntent = resolveOperationIntent(input);
  if (operationIntent === "new_formal_snapshot" && !input.formalSnapshotAuditReason?.trim()) {
    throw new OperationWorkflowError(
      makeError(
        "validation",
        "formal_snapshot_audit_required",
        "new_formal_snapshot requires formalSnapshotAuditReason",
        { retryable: false },
      ),
    );
  }

  let run: OperationRun;
  let reusedExisting = false;

  if (input.runId) {
    const existing = await store.getRun(input.runId);
    if (!existing) {
      throw new OperationWorkflowError(
        makeError("validation", "run_not_found", `Run not found: ${input.runId}`),
      );
    }
    run = existing;
    if (!run.operationIntent) {
      run = await store.updateRun(run.runId, {
        operationIntent,
        formalSnapshotAuditReason: input.formalSnapshotAuditReason,
      });
    }
    reusedExisting = true;
  } else if (operationIntent === "repair_probe") {
    // repair_probe attaches to today's idempotent run when present; never creates a competing formal daily run.
    const existing = await store.findIdempotentRun({
      workflowId: input.workflowId,
      shopId,
      reportDate,
    });
    if (existing) {
      run = await store.updateRun(existing.runId, {
        operationIntent: "repair_probe",
        force: false,
      });
      reusedExisting = true;
    } else {
      run = await createNewRun(store, { ...input, operationIntent, force: false }, shopId, reportDate, now);
    }
  } else if (operationIntent === "daily_observe" && !input.force) {
    const existing = await store.findIdempotentRun({
      workflowId: input.workflowId,
      shopId,
      reportDate,
    });
    if (existing) {
      run = existing;
      reusedExisting = true;
    } else {
      run = await createNewRun(store, { ...input, operationIntent }, shopId, reportDate, now);
    }
  } else {
    // force or new_formal_snapshot → always create a new run
    run = await createNewRun(
      store,
      { ...input, operationIntent, force: input.force || operationIntent === "new_formal_snapshot" },
      shopId,
      reportDate,
      now,
    );
  }

  const locked = await store.acquireLock(run.runId, lockOwner);
  if (!locked) {
    const steps = await store.listSteps(run.runId);
    return {
      runId: run.runId,
      status: run.status,
      reportPath: run.reportPath,
      warnings: [...run.warnings, "lock_held_by_other"],
      steps: steps.map((s) => ({ id: s.id, status: s.status, error: s.error })),
      reusedExisting: true,
    };
  }

  try {
    // Ensure step defs exist
    let steps = await store.listSteps(run.runId);
    if (!steps.length) {
      const defs = workflow.buildSteps(run, { fixtureId: input.fixtureId });
      for (const def of defs) {
        const step = defToStep(def);
        await store.saveStep(run.runId, step);
      }
      steps = await store.listSteps(run.runId);
    }

    await store.updateRun(run.runId, { status: "preflight" });

    // Schedule ready steps
    let guard = 0;
    while (guard++ < 200) {
      steps = await store.listSteps(run.runId);
      const pending = steps.filter((s) => !TERMINAL_STEP.includes(s.status));
      if (!pending.length) break;

      const ready = pending.filter((s) => {
        if (s.status === "running" || s.status === "queued") return false;
        return s.dependsOn.every((dep) => {
          const d = steps.find((x) => x.id === dep);
          return d && SUCCESS_STEP.includes(d.status);
        });
      });

      if (!ready.length) {
        // deadlock / failed deps
        const blocked = pending.filter((s) =>
          s.dependsOn.some((dep) => {
            const d = steps.find((x) => x.id === dep);
            return d && (d.status === "failed" || d.status === "timed_out" || d.status === "cancelled");
          }),
        );
        for (const s of blocked) {
          if (s.status === "pending") {
            s.status = "skipped";
            s.error = makeError("data_unavailable", "dependency_failed", "Upstream step failed", {
              retryable: false,
            });
            await store.saveStep(run.runId, s);
          }
        }
        const still = (await store.listSteps(run.runId)).filter(
          (s) => !TERMINAL_STEP.includes(s.status),
        );
        if (!still.length) break;
        // running steps exist — wait not applicable in sync runner; mark failed if stuck
        for (const s of still) {
          if (s.status === "pending") {
            s.status = "skipped";
            s.error = makeError("permanent", "unsatisfiable_deps", "Dependencies not satisfiable", {
              retryable: false,
            });
            await store.saveStep(run.runId, s);
          }
        }
        break;
      }

      for (const step of ready) {
        if (!opts.ignoreCutoff && isAfterStepCutoff(now()) && step.status === "pending") {
          step.status = "skipped";
          step.error = makeError(
            "policy_denied",
            "after_cutoff",
            "Asia/Shanghai 17:00 cutoff: no new steps",
            { retryable: false },
          );
          await store.saveStep(run.runId, step);
          await store.appendAudit({
            type: "step_skipped_cutoff",
            runId: run.runId,
            stepId: step.id,
            payload: { reportDate },
            occurredAt: nowIso(now),
          });
          continue;
        }

        await executeStep(run, step, workflow, store, now);
        run = (await store.getRun(run.runId))!;
      }
    }

    steps = await store.listSteps(run.runId);
    const status = convergeRunStatus(steps);
    const warnings = [...new Set(run.warnings)];
    const truthfulStatus = warnings.includes("web_only_mobile_pending") ? "partial" : status;
    run = await store.updateRun(run.runId, { status: truthfulStatus, warnings });

    return {
      runId: run.runId,
      status: run.status,
      triAxis: run.triAxis,
      reportPath: run.reportPath,
      warnings: run.warnings,
      steps: steps.map((s) => ({ id: s.id, status: s.status, error: s.error })),
      reusedExisting,
      nextRunPlan: run.nextRunPlan,
      operationIntent: run.operationIntent ?? operationIntent,
    };
  } finally {
    await store.releaseLock(run.runId, lockOwner);
  }
}

async function createNewRun(
  store: WorkflowStore,
  input: RunOperationWorkflowInput,
  shopId: string,
  reportDate: string,
  now: () => Date,
): Promise<OperationRun> {
  const intent = resolveOperationIntent(input);
  const run: OperationRun = {
    schemaVersion: OPERATION_WORKFLOW_SCHEMA_VERSION,
    runId: randomUUID(),
    workflowId: input.workflowId,
    shopId,
    reportDate,
    trigger: input.trigger,
    mode: input.mode,
    status: "created",
    force: Boolean(input.force) || intent === "new_formal_snapshot",
    operationIntent: intent,
    formalSnapshotAuditReason: input.formalSnapshotAuditReason,
    createdAt: now().toISOString(),
    updatedAt: now().toISOString(),
    policyVersion: "observe-v1",
    configVersion: "1",
    warnings: [],
    dataSources: {},
    formalReportSelected: false,
    fixtureId: input.fixtureId,
  };
  await store.createRun(run);
  await store.appendAudit({
    type: "run_created",
    runId: run.runId,
    occurredAt: run.createdAt,
    payload: {
      workflowId: run.workflowId,
      shopId,
      reportDate,
      force: run.force,
      operationIntent: intent,
      fixtureId: input.fixtureId,
      formalSnapshotAuditReason: input.formalSnapshotAuditReason,
    },
  });
  return run;
}

async function executeStep(
  run: OperationRun,
  step: OperationStep,
  workflow: WorkflowDefinition,
  store: WorkflowStore,
  now: () => Date,
): Promise<void> {
  const decision = checkObservePolicy(step.capabilities, {
    runId: run.runId,
    stepId: step.id,
    mode: run.mode,
  });
  if (!decision.allowed) {
    step.status = "failed";
    step.error = policyDenialError(decision.reason);
    step.finishedAt = now().toISOString();
    await store.saveStep(run.runId, step);
    await store.appendAudit({
      ...decision.audit,
      eventId: undefined,
      occurredAt: step.finishedAt,
    });
    return;
  }

  const handler = workflow.handlers[step.id] ?? workflow.handlers["*"];
  if (!handler) {
    step.status = "failed";
    step.error = makeError("permanent", "missing_handler", `No handler for step ${step.id}`, {
      retryable: false,
    });
    step.finishedAt = now().toISOString();
    await store.saveStep(run.runId, step);
    return;
  }

  const maxAttempts = Math.max(1, step.maxAttempts);
  let lastError = step.error;

  for (let attempt = step.attempt + 1; attempt <= maxAttempts; attempt++) {
    step.attempt = attempt;
    step.status = "running";
    step.startedAt = step.startedAt ?? now().toISOString();
    step.error = undefined;
    await store.saveStep(run.runId, step);

    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), step.timeoutMs);

    try {
      const result = await handler({
        run,
        step,
        store,
        signal: ac.signal,
      });
      clearTimeout(timer);
      step.status = "succeeded";
      step.finishedAt = now().toISOString();
      step.outputSummary = result.outputSummary;
      step.artifacts = result.artifacts ?? [];
      await store.saveStep(run.runId, step);

      const patch: Partial<OperationRun> = {};
      if (result.warnings?.length) {
        patch.warnings = [...new Set([...run.warnings, ...result.warnings])];
      }
      if (result.dataSources) {
        patch.dataSources = { ...run.dataSources, ...result.dataSources };
      }
      if (Object.keys(patch).length) {
        Object.assign(run, await store.updateRun(run.runId, patch));
      }
      return;
    } catch (err) {
      clearTimeout(timer);
      const aborted = ac.signal.aborted;
      lastError = aborted
        ? makeError("timeout", "step_timeout", `Step ${step.id} timed out after ${step.timeoutMs}ms`)
        : err instanceof OperationWorkflowError
          ? err.opError
          : makeError(
              "unknown",
              "step_threw",
              err instanceof Error ? err.message : String(err),
              { retryable: attempt < maxAttempts },
            );

      const canRetry = attempt < maxAttempts && lastError.retryable && !aborted;
      if (canRetry) {
        await store.appendAudit({
          type: "step_retry",
          runId: run.runId,
          stepId: step.id,
          occurredAt: now().toISOString(),
          payload: { attempt, error: lastError },
        });
        continue;
      }

      step.status = aborted ? "timed_out" : "failed";
      step.error = lastError;
      step.finishedAt = now().toISOString();
      await store.saveStep(run.runId, step);
      await store.appendAudit({
        type: "step_failed",
        runId: run.runId,
        stepId: step.id,
        occurredAt: step.finishedAt,
        payload: { error: lastError },
      });
      return;
    }
  }
}

export function isTerminalStepStatus(s: StepStatus): boolean {
  return TERMINAL_STEP.includes(s);
}
