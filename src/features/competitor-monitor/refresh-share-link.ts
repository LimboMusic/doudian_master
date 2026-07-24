import { randomUUID } from "node:crypto";
import type { OperationStep } from "../../operations/types.js";
import type { WorkflowStore } from "../../operations/runtime/store.js";
import { isTerminalStepStatus } from "../../operations/runtime/runner.js";
import { makeError } from "../../operations/runtime/errors.js";
import { writeIsolatedEvidence } from "./maintenance.js";
import { normalizeShareUrl } from "./domain/index.js";
import { executeRefreshShareLinkCollect } from "./adapters/douyin-app/index.js";

const CANCEL_GRACE_MS = 10_000;

export type RefreshShareLinkResult = {
  stepId: string;
  status: OperationStep["status"];
  reused: boolean;
  newShareUrl?: string;
};

function idemKey(parentRunId: string, candidateId: string): string {
  return `${parentRunId}::${candidateId}::refresh_share_link`;
}

/**
 * Explicit read-only refresh under parent daily run.
 * Idempotent: in-flight reuse / terminal reuse / no duplicate Appium.
 * Default execute uses Douyin adapter (fixture unless COMPETITOR_MONITOR_DOUYIN_MODE=live).
 */
export async function requestRefreshShareLink(opts: {
  store: WorkflowStore;
  parentRunId: string;
  candidateId: string;
  expectedTitle?: string;
  mode?: "fixture" | "live";
  /** Override executor (tests); default = douyin-app adapter */
  execute?: (ctx: {
    signal: AbortSignal;
    onPartial?: (frag: {
      type: "clipboard_fragment" | "redirect" | "page_fragment";
      raw: string;
    }) => void | Promise<void>;
  }) => Promise<{ shareUrl: string; productId?: string }>;
}): Promise<RefreshShareLinkResult> {
  const parent = await opts.store.getRun(opts.parentRunId);
  if (!parent) throw new Error(`run_not_found:${opts.parentRunId}`);

  const key = idemKey(opts.parentRunId, opts.candidateId);
  const existing = await opts.store.findStepByIdempotencyKey(opts.parentRunId, key);
  if (existing) {
    if (!isTerminalStepStatus(existing.status)) {
      return { stepId: existing.id, status: existing.status, reused: true };
    }
    return {
      stepId: existing.id,
      status: existing.status,
      reused: true,
      newShareUrl: existing.outputSummary?.shareUrl as string | undefined,
    };
  }

  const stepId = `refresh_share_link-${opts.candidateId}-${randomUUID().slice(0, 8)}`;
  const step: OperationStep = {
    id: stepId,
    dependsOn: [],
    idempotencyKey: key,
    capabilities: ["douyin-app.read"],
    timeoutMs: 120_000,
    maxAttempts: 1,
    safeAfterCutoff: true,
    status: "running",
    attempt: 1,
    artifacts: [],
    parentRunId: opts.parentRunId,
    operation: "refresh_share_link",
    startedAt: new Date().toISOString(),
    inputSummary: { candidateId: opts.candidateId },
  };
  await opts.store.saveStep(opts.parentRunId, step);
  await opts.store.appendAudit({
    type: "refresh_share_link_started",
    runId: opts.parentRunId,
    stepId,
    candidateId: opts.candidateId,
    occurredAt: step.startedAt!,
    payload: { idempotencyKey: key },
  });

  const ac = new AbortController();
  const execute =
    opts.execute ??
    ((ctx) =>
      executeRefreshShareLinkCollect({
        candidateId: opts.candidateId,
        expectedTitle: opts.expectedTitle,
        mode: opts.mode,
        signal: ctx.signal,
        onPartial: ctx.onPartial,
      }));

  try {
    const result = await execute({
      signal: ac.signal,
      onPartial: async (frag) => {
        // Fragments must already be redacted by adapter (no full clipboard / Location).
        await writeIsolatedEvidence(opts.store, {
          evidenceId: randomUUID(),
          stepId,
          runId: opts.parentRunId,
          capturedAt: new Date().toISOString(),
          type: frag.type,
          raw: frag.raw,
          reason: "refresh_partial_during_cancel_or_run",
        });
      },
    });
    const norm = normalizeShareUrl(result.shareUrl);
    if (!norm.ok) {
      step.status = "failed";
      step.error = makeError("validation", "share_link_refresh_failed", norm.reason, {
        retryable: false,
      });
      step.finishedAt = new Date().toISOString();
      await opts.store.saveStep(opts.parentRunId, step);
      await opts.store.appendAudit({
        type: "share_link_refresh_failed",
        runId: opts.parentRunId,
        stepId,
        candidateId: opts.candidateId,
        occurredAt: step.finishedAt,
        payload: { reason: norm.reason },
      });
      return { stepId, status: step.status, reused: false };
    }

    // New evidence version only — do not rewrite historical HTML/manifest
    await opts.store.writeJsonArtifact(
      opts.parentRunId,
      `snapshots/share-refresh-${opts.candidateId}-${Date.now()}.json`,
      {
        candidateId: opts.candidateId,
        shareUrl: norm.shareUrl,
        shareCode: norm.shareCode,
        capturedAt: new Date().toISOString(),
        source: "refresh",
      },
    );

    step.status = "succeeded";
    step.outputSummary = { shareUrl: norm.shareUrl, shareCode: norm.shareCode };
    step.finishedAt = new Date().toISOString();
    await opts.store.saveStep(opts.parentRunId, step);
    await opts.store.appendAudit({
      type: "share_link_refresh_succeeded",
      runId: opts.parentRunId,
      stepId,
      candidateId: opts.candidateId,
      occurredAt: step.finishedAt,
      payload: { shareUrl: norm.shareUrl },
    });
    return { stepId, status: "succeeded", reused: false, newShareUrl: norm.shareUrl };
  } catch (err) {
    step.status = "failed";
    step.error = makeError(
      "unknown",
      "share_link_refresh_failed",
      err instanceof Error ? err.message : String(err),
    );
    step.finishedAt = new Date().toISOString();
    await opts.store.saveStep(opts.parentRunId, step);
    return { stepId, status: "failed", reused: false };
  }
}

export async function cancelRefreshShareLink(opts: {
  store: WorkflowStore;
  parentRunId: string;
  stepId: string;
  /** Injected abort + wait for graceful exit */
  cooperate?: (graceMs: number) => Promise<"cancelled" | "forced">;
}): Promise<{ status: OperationStep["status"] }> {
  const step = await opts.store.getStep(opts.parentRunId, opts.stepId);
  if (!step) throw new Error(`step_not_found:${opts.stepId}`);
  if (isTerminalStepStatus(step.status) && step.status !== "running" && step.status !== "queued") {
    await opts.store.appendAudit({
      type: "cancel_refresh_rejected_terminal",
      runId: opts.parentRunId,
      stepId: step.id,
      occurredAt: new Date().toISOString(),
      payload: { status: step.status },
    });
    return { status: step.status };
  }

  step.cancelRequestedAt = new Date().toISOString();
  await opts.store.saveStep(opts.parentRunId, step);
  await opts.store.appendAudit({
    type: "cancel_refresh_requested",
    runId: opts.parentRunId,
    stepId: step.id,
    occurredAt: step.cancelRequestedAt,
    payload: {},
  });

  const outcome =
    (await opts.cooperate?.(CANCEL_GRACE_MS)) ??
    (await defaultCooperate(CANCEL_GRACE_MS));

  if (outcome === "cancelled") {
    step.status = "cancelled";
    step.finishedAt = new Date().toISOString();
    step.error = makeError("cancelled", "cancelled", "Collaborative cancel", { retryable: false });
  } else {
    step.status = "cancelled_forced";
    step.finishedAt = new Date().toISOString();
    step.error = makeError("cancelled", "cancelled_forced", "Forced kill after 10s grace", {
      retryable: false,
    });
  }
  await opts.store.saveStep(opts.parentRunId, step);
  await opts.store.appendAudit({
    type: outcome === "cancelled" ? "refresh_cancelled" : "refresh_cancelled_forced",
    runId: opts.parentRunId,
    stepId: step.id,
    occurredAt: step.finishedAt!,
    payload: { graceMs: CANCEL_GRACE_MS },
  });
  return { status: step.status };
}

async function defaultCooperate(graceMs: number): Promise<"cancelled" | "forced"> {
  // Gate A stub: pretend adapter stops within grace
  await new Promise((r) => setTimeout(r, Math.min(50, graceMs)));
  return "cancelled";
}

export { CANCEL_GRACE_MS };
