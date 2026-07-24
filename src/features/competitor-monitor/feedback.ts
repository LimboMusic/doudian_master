import { randomUUID } from "node:crypto";
import type { WorkflowStore } from "../../operations/runtime/store.js";
import type { AuditEvent } from "../../operations/types.js";
import {
  DOMAIN_SCHEMA_VERSION,
  type HumanReviewEvent,
} from "./domain/index.js";

export const FEEDBACK_ACTIONS = [
  "follow",
  "keep_watching",
  "exclude",
  "insufficient_evidence",
] as const;

export type FeedbackAction = (typeof FEEDBACK_ACTIONS)[number];

export type SubmitFeedbackInput = {
  candidateId: string;
  action: FeedbackAction;
  browserSessionId: string;
  displayName?: string;
  note?: string;
  runId?: string;
  /** ISO occurredAt; defaults to now */
  occurredAt?: string;
};

export function isFeedbackAction(v: unknown): v is FeedbackAction {
  return typeof v === "string" && (FEEDBACK_ACTIONS as readonly string[]).includes(v);
}

/**
 * Persist human review as append-only audit. Feedback may adjust priority only;
 * it must never bypass hard gates (enforced in feedback-priority + evaluateHardGates).
 */
export async function submitCandidateFeedback(
  store: WorkflowStore,
  input: SubmitFeedbackInput,
): Promise<{ event: HumanReviewEvent; audit: AuditEvent }> {
  if (!input.candidateId?.trim()) {
    throw new Error("candidateId_required");
  }
  if (!isFeedbackAction(input.action)) {
    throw new Error("invalid_feedback_action");
  }
  if (!input.browserSessionId?.trim()) {
    throw new Error("browserSessionId_required");
  }

  const occurredAt = input.occurredAt ?? new Date().toISOString();
  const event: HumanReviewEvent = {
    schemaVersion: DOMAIN_SCHEMA_VERSION,
    eventId: randomUUID(),
    candidateId: input.candidateId,
    action: input.action,
    occurredAt,
    actorSessionId: input.browserSessionId,
    actorDisplayName: input.displayName,
    note: input.note,
  };

  const audit = await store.appendAudit({
    type: "human_review_feedback",
    occurredAt,
    runId: input.runId,
    candidateId: input.candidateId,
    payload: {
      eventId: event.eventId,
      schemaVersion: event.schemaVersion,
      candidateId: event.candidateId,
      action: event.action,
      occurredAt: event.occurredAt,
      actorSessionId: event.actorSessionId,
      actorDisplayName: event.actorDisplayName,
      note: event.note,
      hardGateBypass: false,
      boundaryNote: "Feedback adjusts priority only; hard gates still apply.",
    },
  });

  return { event, audit };
}

export async function listHumanReviewEvents(
  store: WorkflowStore,
  filter?: { candidateId?: string; runId?: string },
): Promise<HumanReviewEvent[]> {
  const audits = await store.listAudit({
    runId: filter?.runId,
    type: "human_review_feedback",
  });
  const events: HumanReviewEvent[] = [];
  for (const a of audits) {
    const p = a.payload as Partial<HumanReviewEvent>;
    if (!p.candidateId || !p.action || !p.occurredAt) continue;
    if (filter?.candidateId && p.candidateId !== filter.candidateId) continue;
    events.push({
      schemaVersion: DOMAIN_SCHEMA_VERSION,
      eventId: p.eventId ?? a.eventId,
      candidateId: p.candidateId,
      action: p.action as HumanReviewEvent["action"],
      occurredAt: p.occurredAt,
      actorSessionId: p.actorSessionId,
      actorDisplayName: p.actorDisplayName,
      note: p.note,
    });
  }
  return events.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}
